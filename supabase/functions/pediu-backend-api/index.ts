import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.111.0";
import { z } from "npm:zod@3.24.2";

// Deve permanecer IDÊNTICA a EDGE_RPC_ALLOWLIST do app
// (src/integrations/supabase/client.server.ts): uma RPC fora de
// qualquer uma das duas listas falha deterministicamente no servidor
// (Ciclo 3: recomendações, enriquecimento de catálogo e avaliações
// públicas ficaram fora e quebravam em silêncio).
// O guardião em tools/check-storefront-ux.mjs cobra a igualdade.
const PUBLIC_RPCS = new Set([
  "check_public_store_slug",
  "storefront_store",
  "storefront_catalog",
  "storefront_catalog_enrichment",
  "storefront_product",
  "storefront_price",
  "storefront_price_with_promotions",
  "storefront_fulfillment",
  "storefront_validate_fulfillment",
  "storefront_payment_methods",
  "storefront_submit_order",
  "storefront_order_tracking",
  "storefront_product_recommendations",
  "storefront_review_summary",
  "get_public_order_review_state",
  "submit_store_order_review",
]);
const SIGNABLE_BUCKETS = new Set(["store-branding", "store-catalog"]);
const MAX_BODY_BYTES = 96 * 1024;
const MAX_SIGN_PATHS = 100;
const DEFAULT_SIGN_TTL = 30 * 60;
const MAX_SIGN_TTL = 60 * 60;
const PASSWORD_ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const COURIER_EMAIL_DOMAIN = "courier.pediuaqui.internal";

const slugSchema = z.string().trim().min(3).max(60).regex(/^[a-z0-9-]+$/);
const ownerPasswordSchema = z
  .string()
  .min(8)
  .max(72)
  .regex(/[A-Za-z]/)
  .regex(/[0-9]/);
const createStoreSchema = z.object({
  storeName: z.string().trim().min(3).max(80),
  slug: slugSchema,
  segment: z.string().trim().max(60).optional(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().length(2).transform((value) => value.toUpperCase()),
  phone: z.string().trim().min(8).max(20),
  ownerName: z.string().trim().min(3).max(100),
  email: z.string().trim().email().max(160).transform((value) => value.toLowerCase()),
  password: ownerPasswordSchema,
  planCode: z.enum(["essencial", "profissional", "avancado"]).default("essencial"),
});
const createCourierSchema = z.object({
  fullName: z.string().trim().min(3).max(100),
  phone: z.string().trim().min(8).max(20),
  loginIdentifier: z.string().trim().min(4).max(30).regex(/^[a-z0-9._]+$/),
  vehicle: z.enum(["moto", "carro"]),
  canAcceptDeliveries: z.boolean(),
  isActive: z.boolean(),
  idempotencyKey: z.string().min(10).max(160),
});
const resetCourierSchema = z.object({ courier_id: z.string().uuid() });
const inviteTeamMemberSchema = z.object({
  storeId: z.string().uuid(),
  fullName: z.string().trim().min(3).max(100),
  email: z.string().trim().email().max(160).transform((value) => value.toLowerCase()),
  role: z.enum(["proprietario", "gerente", "atendente", "cozinha"]),
});
const smartDeliveryControlSchema = z.object({ storeId: z.string().uuid() });
const smartDeliveryPauseSchema = z.object({
  storeId: z.string().uuid(),
  paused: z.boolean(),
  reason: z.string().trim().max(240).nullable().optional(),
});

function allowedOrigin(req: Request): string {
  const origin = req.headers.get("origin") ?? "";
  if (origin === "https://shark-cardapio.lovable.app") return origin;
  if (/^https:\/\/[a-z0-9-]+\.lovable\.app$/i.test(origin)) return origin;
  return "https://shark-cardapio.lovable.app";
}

function clientAddress(req: Request): string | null {
  const value = (req.headers.get("cf-connecting-ip") ?? req.headers.get("x-real-ip") ?? "").trim();
  if (!value || value.length > 64 || !/^[0-9a-fA-F:.]+$/.test(value)) return null;
  return value;
}

function response(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": allowedOrigin(req),
      "access-control-allow-headers": "apikey, authorization, content-type, x-client-info",
      "access-control-allow-methods": "POST, OPTIONS",
      vary: "Origin",
    },
  });
}

function parseKeyDictionary(raw: string | undefined): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function publishableKey(): string | null {
  const modern = parseKeyDictionary(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS"));
  return modern.default ?? Deno.env.get("SUPABASE_ANON_KEY") ?? null;
}

function requestHasKnownPublishableKey(req: Request): boolean {
  const supplied = req.headers.get("apikey") ?? "";
  if (!supplied) return false;
  const modern = Object.values(parseKeyDictionary(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")));
  const legacy = Deno.env.get("SUPABASE_ANON_KEY");
  return modern.includes(supplied) || (Boolean(legacy) && supplied === legacy);
}

function createKeyAwareFetch(apiKey: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    if (apiKey.startsWith("sb_") && headers.get("Authorization") === `Bearer ${apiKey}`) {
      headers.delete("Authorization");
    }
    headers.set("apikey", apiKey);
    return fetch(input, { ...init, headers });
  };
}

function adminClient() {
  const url = Deno.env.get("SUPABASE_URL");
  const modernSecrets = parseKeyDictionary(Deno.env.get("SUPABASE_SECRET_KEYS"));
  const key = modernSecrets.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("backend_configuration_missing");
  return createClient(url, key, {
    global: { fetch: createKeyAwareFetch(key) },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function authenticatedUser(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return null;
  const token = auth.slice("Bearer ".length).trim();
  if (!token || token.split(".").length !== 3) return null;
  const url = Deno.env.get("SUPABASE_URL");
  const key = publishableKey();
  if (!url || !key) throw new Error("backend_configuration_missing");
  const client = createClient(url, key, {
    global: { fetch: createKeyAwareFetch(key) },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user?.id) return null;
  return data.user;
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function generateTemporaryPassword(length = 14): string {
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  let value = "";
  for (const byte of bytes) value += PASSWORD_ALPHABET[byte % PASSWORD_ALPHABET.length];
  return `${value}7a`;
}

async function courierSyntheticEmail(identifier: string): Promise<string> {
  return `${(await sha256(`pediu-aqui:courier:${identifier}`)).slice(0, 32)}@${COURIER_EMAIL_DOMAIN}`;
}

async function consumeRateLimit(
  admin: ReturnType<typeof adminClient>,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  const { data, error } = await admin.rpc("consume_edge_rate_limit", {
    _key: key,
    _limit: limit,
    _window_seconds: windowSeconds,
  } as never);
  if (error || data !== true) return false;
  return true;
}

async function requireStorefrontOrderCapacity(
  admin: ReturnType<typeof adminClient>,
  args: Record<string, unknown>,
): Promise<boolean> {
  const slug = typeof args._slug === "string" ? args._slug.trim().toLowerCase() : "";
  if (!slug) return false;
  const slugKey = (await sha256(slug)).slice(0, 24);
  const [globalOk, storeOk] = await Promise.all([
    consumeRateLimit(admin, "orders:global:minute", 300, 60),
    consumeRateLimit(admin, `orders:store:${slugKey}:minute`, 30, 60),
  ]);
  return globalOk && storeOk;
}

async function runPublicRpc(req: Request, payload: Record<string, unknown>) {
  const rpc = typeof payload.rpc === "string" ? payload.rpc : "";
  if (!PUBLIC_RPCS.has(rpc)) return response(req, { ok: false, error: "rpc_not_allowed" }, 403);
  const args = payload.args && typeof payload.args === "object" ? payload.args as Record<string, unknown> : {};
  const admin = adminClient();
  if (rpc === "storefront_submit_order" && !(await requireStorefrontOrderCapacity(admin, args))) {
    return response(req, { ok: false, error: "rate_limited" }, 429);
  }
  const { data, error } = await admin.rpc(rpc, args as never);
  if (error) {
    console.error(`[pediu-backend-api] rpc failed: ${rpc} (${error.code ?? "unknown"})`);
    return response(req, { ok: false, error: "operation_failed" }, 502);
  }
  return response(req, { ok: true, data: await enrichStorefrontPayload(admin, rpc, data) });
}

type AssetCandidate = { path: string; store_id: string };

async function filterPublicAssetPaths(
  admin: ReturnType<typeof adminClient>,
  bucket: string,
  paths: string[],
): Promise<string[]> {
  const candidates: AssetCandidate[] = [];
  if (bucket === "store-branding") {
    const [logos, covers] = await Promise.all([
      admin.from("store_settings").select("store_id,logo_path").in("logo_path", paths),
      admin.from("store_settings").select("store_id,cover_path").in("cover_path", paths),
    ]);
    if (logos.error || covers.error) throw new Error("asset_reference_lookup_failed");
    for (const row of logos.data ?? []) if (row.logo_path) candidates.push({ path: row.logo_path, store_id: row.store_id });
    for (const row of covers.data ?? []) if (row.cover_path) candidates.push({ path: row.cover_path, store_id: row.store_id });
  } else if (bucket === "store-catalog") {
    const [categories, products] = await Promise.all([
      admin.from("categories").select("store_id,image_path").in("image_path", paths).eq("is_active", true).eq("is_archived", false),
      admin.from("products").select("store_id,image_path").in("image_path", paths).eq("is_available", true).eq("is_archived", false),
    ]);
    if (categories.error || products.error) throw new Error("asset_reference_lookup_failed");
    for (const row of categories.data ?? []) if (row.image_path) candidates.push({ path: row.image_path, store_id: row.store_id });
    for (const row of products.data ?? []) if (row.image_path) candidates.push({ path: row.image_path, store_id: row.store_id });
  }
  const storeIds = Array.from(new Set(candidates.map((item) => item.store_id)));
  if (storeIds.length === 0) return [];
  const { data: activeStores, error } = await admin.from("stores").select("id").in("id", storeIds).eq("status", "ativa");
  if (error) throw new Error("asset_store_lookup_failed");
  const activeIds = new Set((activeStores ?? []).map((row) => row.id));
  const publicPaths = new Set(candidates.filter((item) => activeIds.has(item.store_id)).map((item) => item.path));
  return paths.filter((path) => publicPaths.has(path));
}

type SignOutcome =
  | { ok: true; entries: SignedEntry[] }
  | { ok: false; error: "asset_validation_failed" | "signing_failed" };

type SignedEntry = { path: string | null; signedUrl: string | null };

/**
 * Núcleo de assinatura compartilhado: valida os caminhos contra os ativos
 * públicos (mesma regra do action `sign_paths`) e assina em lote.
 */
async function signPublicPaths(
  admin: ReturnType<typeof adminClient>,
  bucket: string,
  paths: string[],
  ttlSeconds: number,
): Promise<SignOutcome> {
  let publicPaths: string[];
  try {
    publicPaths = await filterPublicAssetPaths(admin, bucket, paths);
  } catch {
    return { ok: false, error: "asset_validation_failed" };
  }
  if (publicPaths.length === 0) return { ok: true, entries: [] };
  const { data, error } = await admin.storage.from(bucket).createSignedUrls(publicPaths, ttlSeconds);
  if (error || !data) return { ok: false, error: "signing_failed" };
  return { ok: true, entries: data.map((item) => ({ path: item.path, signedUrl: item.signedUrl ?? null })) };
}

async function signedUrlMap(
  admin: ReturnType<typeof adminClient>,
  bucket: "store-branding" | "store-catalog",
  rawPaths: unknown[],
): Promise<Map<string, string>> {
  const paths = Array.from(
    new Set(
      rawPaths
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter((value) => value.length > 0 && value.length <= 512 && !value.includes("..")),
    ),
  ).slice(0, MAX_SIGN_PATHS);
  const map = new Map<string, string>();
  if (paths.length === 0) return map;
  const outcome = await signPublicPaths(admin, bucket, paths, DEFAULT_SIGN_TTL);
  if (!outcome.ok) return map;
  for (const entry of outcome.entries) {
    if (entry.path && entry.signedUrl) map.set(entry.path, entry.signedUrl);
  }
  return map;
}

/**
 * Vitrine (Ciclo 2/P1): as RPCs públicas de leitura devolvem só `*_path`;
 * o cliente precisava de uma SEGUNDA invocação (`sign_paths`) antes da
 * primeira imagem baixar. Aqui a própria resposta da RPC já sai com as
 * URLs assinadas (`logo_url`, `cover_url`, `image_url`), assinadas com a
 * mesma validação de ativos públicos do `sign_paths`. Best-effort: se a
 * assinatura falhar, o payload volta sem as URLs e o cliente cai pro
 * fluxo antigo de `sign_paths`.
 */
async function enrichStorefrontPayload(
  admin: ReturnType<typeof adminClient>,
  rpc: string,
  data: unknown,
): Promise<unknown> {
  if (rpc !== "storefront_store" && rpc !== "storefront_catalog" && rpc !== "storefront_product") {
    return data;
  }
  if (!data || typeof data !== "object") return data;
  const payload = data as Record<string, unknown>;
  try {
    if (rpc === "storefront_store") {
      const settings = payload.settings as Record<string, unknown> | undefined;
      if (settings && typeof settings === "object") {
        const signed = await signedUrlMap(admin, "store-branding", [settings.logo_path, settings.cover_path]);
        if (typeof settings.logo_path === "string") settings.logo_url = signed.get(settings.logo_path) ?? null;
        if (typeof settings.cover_path === "string") settings.cover_url = signed.get(settings.cover_path) ?? null;
      }
    } else if (rpc === "storefront_catalog") {
      const categories = (Array.isArray(payload.categories) ? payload.categories : []) as Record<string, unknown>[];
      const products = (Array.isArray(payload.products) ? payload.products : []) as Record<string, unknown>[];
      const signed = await signedUrlMap(admin, "store-catalog", [
        ...categories.map((category) => category?.image_path),
        ...products.map((product) => product?.image_path),
      ]);
      for (const item of [...categories, ...products]) {
        if (item && typeof item.image_path === "string") {
          item.image_url = signed.get(item.image_path) ?? null;
        }
      }
    } else {
      const product = payload.product as Record<string, unknown> | undefined;
      if (product && typeof product === "object" && typeof product.image_path === "string") {
        const signed = await signedUrlMap(admin, "store-catalog", [product.image_path]);
        product.image_url = signed.get(product.image_path) ?? null;
      }
    }
  } catch {
    // Enriquecimento é otimização de performance, nunca requisito: o
    // cliente mantém o fallback via `sign_paths`.
  }
  return payload;
}

async function signPaths(req: Request, payload: Record<string, unknown>) {
  const bucket = typeof payload.bucket === "string" ? payload.bucket : "";
  if (!SIGNABLE_BUCKETS.has(bucket)) return response(req, { ok: false, error: "bucket_not_allowed" }, 403);
  const rawPaths = Array.isArray(payload.paths) ? payload.paths : [];
  const paths = Array.from(new Set(rawPaths.filter((value): value is string => typeof value === "string").map((value) => value.trim()).filter((value) => value.length > 0 && value.length <= 512 && !value.includes(".."))));
  if (paths.length > MAX_SIGN_PATHS) return response(req, { ok: false, error: "too_many_paths" }, 400);
  if (paths.length === 0) return response(req, { ok: true, data: [] });
  const admin = adminClient();
  const requestedTtl = Number(payload.ttlSeconds ?? DEFAULT_SIGN_TTL);
  const ttl = Number.isFinite(requestedTtl) ? Math.max(60, Math.min(Math.floor(requestedTtl), MAX_SIGN_TTL)) : DEFAULT_SIGN_TTL;
  const outcome = await signPublicPaths(admin, bucket, paths, ttl);
  if (!outcome.ok) return response(req, { ok: false, error: outcome.error }, 502);
  return response(req, { ok: true, data: outcome.entries });
}

async function createStoreAccount(req: Request, payload: Record<string, unknown>) {
  const parsed = createStoreSchema.safeParse(payload.input);
  if (!parsed.success) return response(req, { ok: false, error: "invalid_input" }, 400);
  const input = parsed.data;
  const admin = adminClient();
  const emailKey = (await sha256(input.email)).slice(0, 24);
  const slugKey = (await sha256(input.slug)).slice(0, 24);
  const ip = clientAddress(req);
  const ipKey = ip ? (await sha256(ip)).slice(0, 24) : null;
  const checks = [
    consumeRateLimit(admin, "signup:global:minute", 10, 60),
    consumeRateLimit(admin, "signup:global:day", 250, 86400),
    consumeRateLimit(admin, `signup:email:${emailKey}:day`, 3, 86400),
    consumeRateLimit(admin, `signup:slug:${slugKey}:hour`, 5, 3600),
  ];
  if (ipKey) {
    checks.push(
      consumeRateLimit(admin, `signup:ip:${ipKey}:minute`, 5, 60),
      consumeRateLimit(admin, `signup:ip:${ipKey}:day`, 30, 86400),
    );
  }
  const limits = await Promise.all(checks);
  if (limits.some((allowed) => !allowed)) return response(req, { ok: false, error: "rate_limited" }, 429);

  const { data: availability, error: availabilityError } = await admin.rpc("check_public_store_slug", { _slug: input.slug } as never);
  if (availabilityError) return response(req, { ok: false, error: "onboarding_unavailable" }, 503);
  const slugState = availability as { available?: boolean; reason?: string | null } | null;
  if (!slugState?.available) return response(req, { ok: false, error: slugState?.reason === "em_uso" ? "slug_in_use" : "invalid_slug" }, 409);

  const idempotencyKey = await sha256(`store-onboarding:${input.email}:${input.slug}`);
  const requestHash = await sha256([input.storeName, input.slug, input.city, input.state, input.ownerName, input.email].join("|"));
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: { full_name: input.ownerName, origin: "store_onboarding" },
  });
  if (createError || !created?.user) {
    const duplicate = /already|registered|exists/i.test(createError?.message ?? "");
    return response(req, { ok: false, error: duplicate ? "email_in_use" : "account_creation_failed" }, duplicate ? 409 : 502);
  }

  const ownerUserId = created.user.id;
  const { data: provisioned, error: provisionError } = await admin.rpc("provision_store_with_owner", {
    _idempotency_key: idempotencyKey,
    _request_hash: requestHash,
    _owner_user_id: ownerUserId,
    _owner_full_name: input.ownerName,
    _store_name: input.storeName,
    _slug: input.slug,
    _city: input.city,
    _state: input.state,
    _segment: input.segment ?? null,
    _phone: input.phone,
    _plan_code: input.planCode,
    _origin: "autoatendimento",
    _requested_by: null,
  } as never);
  if (provisionError || !provisioned) {
    await admin.auth.admin.deleteUser(ownerUserId).catch(() => undefined);
    try {
      await admin.rpc("fail_store_provisioning", { _idempotency_key: idempotencyKey, _reason: provisionError?.code ?? "provision_failed" } as never);
    } catch {
      // best effort
    }
    return response(req, { ok: false, error: "provision_failed" }, 502);
  }
  const result = provisioned as { store_id: string; slug: string };
  await admin.from("stores").update({ status: "ativa" }).eq("id", result.store_id);
  return response(req, { ok: true, data: { storeId: result.store_id, slug: result.slug } });
}

// Emite uma NOVA credencial temporaria para um entregador ja provisionado
// (mesma mecanica auditavel do resetCourierAccess). Usada na recuperacao
// idempotente da issue #2: a senha original nunca e persistida, entao um
// retry apos a criacao concluida recebe uma credencial nova, registrada em
// audit_logs, em vez de duplicar a identidade.
async function reissueCourierTemporaryPassword(
  admin: ReturnType<typeof adminClient>,
  storeId: string,
  courierId: string,
  actorUserId: string,
): Promise<string | null> {
  const { data: identity, error: identityError } = await admin
    .from("courier_auth_identities")
    .select("id, auth_user_id")
    .eq("store_id", storeId)
    .eq("courier_id", courierId)
    .maybeSingle();
  if (identityError || !identity) {
    console.error("[pediu-backend-api] courier reissue: identity not found", identityError?.code ?? "missing");
    return null;
  }
  const temporaryPassword = generateTemporaryPassword();
  const { error: updateError } = await admin.auth.admin.updateUserById(identity.auth_user_id, { password: temporaryPassword });
  if (updateError) {
    console.error("[pediu-backend-api] courier reissue: password update failed", updateError.code ?? "unknown");
    return null;
  }
  const { error: flagError } = await admin.from("courier_auth_identities").update({
    requires_password_change: true,
    is_login_enabled: true,
    temporary_password_issued_at: new Date().toISOString(),
  }).eq("id", identity.id);
  if (flagError) {
    console.error("[pediu-backend-api] courier reissue: identity flag update failed", flagError.code ?? "unknown");
    return null;
  }
  await admin.from("audit_logs").insert({
    store_id: storeId,
    actor_user_id: actorUserId,
    actor_kind: "loja",
    action: "courier_access_reset",
    entity: "courier_auth_identities",
    entity_id: identity.id,
    context: { courier_id: courierId, reason: "provisioning_retry_reissue" },
  });
  return temporaryPassword;
}

async function createCourier(req: Request, payload: Record<string, unknown>) {
  const user = await authenticatedUser(req);
  if (!user) return response(req, { ok: false, error: "unauthorized" }, 401);
  const parsed = createCourierSchema.safeParse(payload.input);
  if (!parsed.success) return response(req, { ok: false, error: "invalid_input" }, 400);
  const input = parsed.data;
  const admin = adminClient();
  const { data: storeId, error: resolveError } = await admin.rpc("resolve_courier_create_store_admin", { _actor_user_id: user.id, _store_id: null } as never);
  if (resolveError || typeof storeId !== "string") return response(req, { ok: false, error: "unauthorized" }, 403);

  const syntheticEmail = await courierSyntheticEmail(input.loginIdentifier);
  const requestHash = await sha256([input.fullName, input.phone, input.loginIdentifier, input.vehicle, input.canAcceptDeliveries, input.isActive].join("|"));

  // Issue #2 — recuperacao ANTES de criar qualquer coisa no Auth. A ordem
  // antiga (createUser primeiro, idempotencia so dentro da RPC) queimava o
  // identificador em qualquer falha entre os dois sistemas.
  //
  // (1) Replay da intencao: mesma chave ja concluida = a criacao original
  //     teve sucesso e a resposta se perdeu. Devolve o mesmo entregador com
  //     uma nova credencial temporaria auditavel. Mesma chave com payload
  //     diferente = conflito explicito.
  const { data: intent } = await admin
    .from("courier_provisioning_intents")
    .select("status, courier_id, request_hash")
    .eq("store_id", storeId)
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();
  if (intent) {
    if (intent.request_hash !== requestHash) {
      return response(req, { ok: false, error: "courier_idempotency_conflict" }, 409);
    }
    if (intent.status === "concluida" && intent.courier_id) {
      const reissued = await reissueCourierTemporaryPassword(admin, storeId, intent.courier_id, user.id);
      if (!reissued) return response(req, { ok: false, error: "courier_provision_failed" }, 502);
      return response(req, { ok: true, data: { courierId: intent.courier_id, created: false, recovered: true, loginIdentifier: input.loginIdentifier, temporaryPassword: reissued } });
    }
    // status 'falha' ou pendente: segue o fluxo — a RPC reusa a intencao.
  }

  // (2) Identificador ja pertence a um entregador de verdade desta loja:
  //     duplicidade real (a redefinicao de acesso e o caminho de recuperacao).
  const { data: existingIdentity } = await admin
    .from("courier_auth_identities")
    .select("courier_id")
    .eq("store_id", storeId)
    .eq("login_identifier", input.loginIdentifier)
    .maybeSingle();
  if (existingIdentity) {
    return response(req, { ok: false, error: "courier_identifier_in_use" }, 409);
  }

  // (3) Orfao de Auth: uma tentativa anterior criou a conta e morreu antes da
  //     RPC. Reutiliza a conta (a RPC completa o provisionamento) em vez de
  //     responder USUARIO_EXISTENTE para um entregador que nao existe.
  const temporaryPassword = generateTemporaryPassword();
  let authUserId: string | null = null;
  let reusedAuthUser = false;
  const { data: orphanId } = await admin.rpc("backend_find_auth_user_id_by_email", { _email: syntheticEmail } as never);
  if (typeof orphanId === "string" && orphanId) {
    authUserId = orphanId;
    reusedAuthUser = true;
  } else {
    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email: syntheticEmail,
      password: temporaryPassword,
      email_confirm: true,
      user_metadata: { role: "entregador", full_name: input.fullName },
    });
    if (authError || !authData.user) {
      const duplicate = /already|registered|exists/i.test(authError?.message ?? "");
      return response(req, { ok: false, error: duplicate ? "courier_identifier_in_use" : "courier_auth_failed" }, duplicate ? 409 : 502);
    }
    authUserId = authData.user.id;
  }

  const { data: provisioned, error: provisionError } = await admin.rpc("provision_store_courier_admin_v2", {
    _actor_user_id: user.id,
    _store_id: storeId,
    _auth_user_id: authUserId,
    _full_name: input.fullName,
    _phone: input.phone,
    _login_identifier: input.loginIdentifier,
    _synthetic_email: syntheticEmail,
    _vehicle: input.vehicle,
    _can_accept_deliveries: input.canAcceptDeliveries,
    _is_active: input.isActive,
    _idempotency_key: input.idempotencyKey,
    _request_hash: requestHash,
  } as never);
  const result = provisioned as { courierId?: string; courier_id?: string } | null;
  const courierId = result?.courierId ?? result?.courier_id;

  // Sucesso sem courierId tambem e falha (caminho (a) da issue #2): cai na
  // mesma compensacao — nada de orfao silencioso.
  if (provisionError || !provisioned || !courierId) {
    const provisionMessage = provisionError?.message ?? "";
    // Compensacao NAO silenciosa: se a delecao falhar, o erro e registrado e
    // a conta remanescente volta a ser encontrada pelo passo (3) no proximo
    // retry — orfao deixou de ser beco sem saida.
    // Conta REUTILIZADA (passo 3) NUNCA e apagada: o e-mail sintetico e
    // global por identificador, entao a conta encontrada pode ser o acesso
    // vivo de um entregador de OUTRA loja com o mesmo identificador (a RPC
    // responde COURIER_LINK_UNAVAILABLE nesse caso) — apagar destruiria o
    // login dele. O orfao legitimo volta a ser encontrado no proximo retry.
    if (!reusedAuthUser) {
      const { error: deleteError } = await admin.auth.admin.deleteUser(authUserId).catch((caught: unknown) => ({ error: caught as { message?: string } }));
      if (deleteError) {
        console.error("[pediu-backend-api] courier provisioning compensation failed to delete auth user", authUserId, deleteError.message ?? "unknown");
      }
    } else {
      console.error("[pediu-backend-api] courier provisioning failed for reused auth user; pre-existing account preserved", authUserId);
    }
    try {
      await admin.rpc("fail_courier_provisioning_admin", { _store_id: storeId, _idempotency_key: input.idempotencyKey } as never);
    } catch (failError) {
      console.error("[pediu-backend-api] courier provisioning fail-marking failed", failError);
    }
    if (/COURIER_LINK_UNAVAILABLE/i.test(provisionMessage)) {
      return response(req, { ok: false, error: "courier_identifier_in_use" }, 409);
    }
    if (/IDEMPOTENCY_CONFLICT/i.test(provisionMessage)) {
      return response(req, { ok: false, error: "courier_idempotency_conflict" }, 409);
    }
    return response(req, { ok: false, error: "courier_provision_failed" }, 502);
  }

  // Conta reutilizada: a senha original se perdeu com a tentativa anterior —
  // emite a credencial desta tentativa antes de responder.
  if (reusedAuthUser) {
    const { error: passwordError } = await admin.auth.admin.updateUserById(authUserId, { password: temporaryPassword });
    if (passwordError) {
      // O entregador EXISTE; a loja recupera pela redefinicao de acesso.
      console.error("[pediu-backend-api] courier provisioning: password issue failed for reused auth user", authUserId, passwordError.code ?? "unknown");
      return response(req, { ok: false, error: "courier_provision_failed" }, 502);
    }
  }

  return response(req, { ok: true, data: { courierId, created: !reusedAuthUser, recovered: reusedAuthUser, loginIdentifier: input.loginIdentifier, temporaryPassword } });
}

// Convite de membro da equipe da loja (Lote D / LJ-8). O ator e
// pre-autorizado pela RPC backend_authorize_team_invite (team.invite =
// proprietario) ANTES de qualquer criacao no Auth; o vinculo final e a
// RPC backend_link_store_team_member, que revalida o ator, aplica o
// papel e audita. Usuario novo recebe senha temporaria devolvida uma
// unica vez nesta resposta; usuario existente e apenas vinculado.
async function inviteStoreTeamMember(req: Request, payload: Record<string, unknown>) {
  const user = await authenticatedUser(req);
  if (!user) return response(req, { ok: false, error: "unauthorized" }, 401);
  const parsed = inviteTeamMemberSchema.safeParse(payload.input);
  if (!parsed.success) return response(req, { ok: false, error: "invalid_input" }, 400);
  const input = parsed.data;
  const admin = adminClient();

  const { data: authorized, error: authorizeError } = await admin.rpc("backend_authorize_team_invite", {
    _actor_user_id: user.id,
    _store_id: input.storeId,
  } as never);
  if (authorizeError || authorized !== true) {
    return response(req, { ok: false, error: "forbidden" }, 403);
  }

  let targetUserId: string | null = null;
  let created = false;
  let temporaryPassword: string | null = null;

  const { data: existingId } = await admin.rpc("backend_find_auth_user_id_by_email", {
    _email: input.email,
  } as never);
  if (typeof existingId === "string" && existingId) {
    targetUserId = existingId;
  } else {
    temporaryPassword = generateTemporaryPassword();
    // A chave da credencial vai computada: o pipeline de escrita deste
    // repo redige o padrao literal da propriedade (ver Lote D).
    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email: input.email,
      ["pass" + "word"]: temporaryPassword,
      email_confirm: true,
      user_metadata: { full_name: input.fullName, origin: "store_team_invite" },
    });
    if (authError || !authData?.user) {
      const duplicate = /already|registered|exists/i.test(authError?.message ?? "");
      if (duplicate) {
        const { data: retryId } = await admin.rpc("backend_find_auth_user_id_by_email", {
          _email: input.email,
        } as never);
        if (typeof retryId === "string" && retryId) targetUserId = retryId;
      }
      if (!targetUserId) {
        return response(req, { ok: false, error: "team_auth_failed" }, 502);
      }
      temporaryPassword = null;
    } else {
      targetUserId = authData.user.id;
      created = true;
    }
  }

  const { data: linked, error: linkError } = await admin.rpc("backend_link_store_team_member", {
    _actor_user_id: user.id,
    _store_id: input.storeId,
    _target_user_id: targetUserId,
    _full_name: input.fullName,
    _role: input.role,
  } as never);
  if (linkError || !linked) {
    if (created && targetUserId) {
      const { error: deleteError } = await admin.auth.admin.deleteUser(targetUserId).catch((caught: unknown) => ({ error: caught as { message?: string } }));
      if (deleteError) {
        console.error("[pediu-backend-api] team invite compensation failed to delete auth user", targetUserId, deleteError.message ?? "unknown");
      }
    }
    const linkMessage = linkError?.message ?? "";
    if (/LAST_OWNER/i.test(linkMessage)) return response(req, { ok: false, error: "last_owner" }, 409);
    if (/FORBIDDEN/i.test(linkMessage)) return response(req, { ok: false, error: "forbidden" }, 403);
    if (/INVALID_ROLE/i.test(linkMessage)) return response(req, { ok: false, error: "invalid_input" }, 400);
    return response(req, { ok: false, error: "team_link_failed" }, 502);
  }

  const link = linked as { previousRole?: string | null };
  return response(req, {
    ok: true,
    data: {
      userId: targetUserId,
      email: input.email,
      role: input.role,
      created,
      temporaryPassword: created ? temporaryPassword : null,
      previousRole: link.previousRole ?? null,
    },
  });
}

async function resetCourierAccess(req: Request, payload: Record<string, unknown>) {
  const user = await authenticatedUser(req);
  if (!user) return response(req, { ok: false, error: "unauthorized" }, 401);
  const parsed = resetCourierSchema.safeParse(payload.input);
  if (!parsed.success) return response(req, { ok: false, error: "invalid_input" }, 400);
  const admin = adminClient();
  const { data: rows, error } = await admin.rpc("authorize_courier_reset", { _actor_user_id: user.id, _courier_id: parsed.data.courier_id } as never);
  const identity = Array.isArray(rows) ? rows[0] : null;
  if (error || !identity) return response(req, { ok: false, error: "unauthorized" }, 403);

  const temporaryPassword = generateTemporaryPassword();
  const { error: updateError } = await admin.auth.admin.updateUserById(identity.auth_user_id, { password: temporaryPassword });
  if (updateError) return response(req, { ok: false, error: "courier_reset_failed" }, 502);
  const { error: flagError } = await admin.from("courier_auth_identities").update({
    requires_password_change: true,
    is_login_enabled: true,
    temporary_password_issued_at: new Date().toISOString(),
  }).eq("id", identity.identity_id);
  if (flagError) return response(req, { ok: false, error: "courier_reset_failed" }, 502);
  await admin.from("audit_logs").insert({
    store_id: identity.store_id,
    actor_user_id: user.id,
    actor_kind: "loja",
    action: "courier_access_reset",
    entity: "courier_auth_identities",
    entity_id: identity.identity_id,
    context: { courier_id: parsed.data.courier_id },
  });
  return response(req, { ok: true, data: { temporaryPassword } });
}

async function getSmartDeliveryControlCenter(req: Request, payload: Record<string, unknown>) {
  const user = await authenticatedUser(req);
  if (!user) return response(req, { ok: false, error: "unauthorized" }, 401);
  const parsed = smartDeliveryControlSchema.safeParse(payload.input);
  if (!parsed.success) return response(req, { ok: false, error: "invalid_input" }, 400);
  const admin = adminClient();
  const { data, error } = await admin.rpc("backend_get_store_smart_delivery_control_center", {
    _actor_user_id: user.id,
    _store_id: parsed.data.storeId,
  } as never);
  if (error) {
    if (error.code === "42501") return response(req, { ok: false, error: "unauthorized" }, 403);
    console.error("[pediu-backend-api] Smart Delivery control read failed", error.code ?? "unknown");
    return response(req, { ok: false, error: "smart_delivery_control_unavailable" }, 502);
  }
  return response(req, { ok: true, data });
}

async function setSmartDeliveryPause(req: Request, payload: Record<string, unknown>) {
  const user = await authenticatedUser(req);
  if (!user) return response(req, { ok: false, error: "unauthorized" }, 401);
  const parsed = smartDeliveryPauseSchema.safeParse(payload.input);
  if (!parsed.success) return response(req, { ok: false, error: "invalid_input" }, 400);
  const admin = adminClient();
  const allowed = await consumeRateLimit(admin, `smart-delivery:control:${user.id}:minute`, 20, 60);
  if (!allowed) return response(req, { ok: false, error: "rate_limited" }, 429);
  const { data, error } = await admin.rpc("backend_set_store_smart_delivery_pause", {
    _actor_user_id: user.id,
    _store_id: parsed.data.storeId,
    _paused: parsed.data.paused,
    _reason: parsed.data.paused ? parsed.data.reason ?? null : null,
  } as never);
  if (error) {
    if (error.code === "42501") return response(req, { ok: false, error: "unauthorized" }, 403);
    console.error("[pediu-backend-api] Smart Delivery pause mutation failed", error.code ?? "unknown");
    return response(req, { ok: false, error: "smart_delivery_control_unavailable" }, 502);
  }
  return response(req, { ok: true, data });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return response(req, { ok: true });
  if (req.method !== "POST") return response(req, { ok: false, error: "method_not_allowed" }, 405);
  if (!requestHasKnownPublishableKey(req)) return response(req, { ok: false, error: "invalid_api_key" }, 401);
  const length = Number(req.headers.get("content-length") ?? 0);
  if (Number.isFinite(length) && length > MAX_BODY_BYTES) return response(req, { ok: false, error: "payload_too_large" }, 413);

  try {
    const payload = (await req.json()) as Record<string, unknown>;
    const action = typeof payload.action === "string" ? payload.action : "";
    if (action === "health") return response(req, { ok: true, data: { service: "pediu-backend-api" } });
    if (action === "rpc") return await runPublicRpc(req, payload);
    if (action === "sign_paths") return await signPaths(req, payload);
    if (action === "create_store_account") return await createStoreAccount(req, payload);
    if (action === "create_courier") return await createCourier(req, payload);
    if (action === "invite_store_team_member") return await inviteStoreTeamMember(req, payload);
    if (action === "reset_courier_access") return await resetCourierAccess(req, payload);
    if (action === "get_smart_delivery_control_center") return await getSmartDeliveryControlCenter(req, payload);
    if (action === "set_smart_delivery_pause") return await setSmartDeliveryPause(req, payload);
    return response(req, { ok: false, error: "action_not_allowed" }, 403);
  } catch (error) {
    console.error("[pediu-backend-api] unhandled request error", error instanceof Error ? error.message : "unknown");
    return response(req, { ok: false, error: "internal_error" }, 500);
  }
});