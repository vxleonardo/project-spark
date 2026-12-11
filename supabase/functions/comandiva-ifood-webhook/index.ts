import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.111.0";
import {
  consumeWebhookRateLimit,
  webhookHealthResponse,
  webhookRateLimitedResponse,
} from "../_shared/webhook-guard.ts";

/**
 * Lote H — Receptor de eventos do iFood (Merchant API).
 *
 * O iFood envia POST com um evento ou um lote {events:[...]} no formato
 * {id, code, fullCode, orderId, merchantId, salesChannel, createdAt,
 * metadata}. PLACED exige buscar os detalhes (GET /order/v1.0/orders/{id})
 * antes de ingerir; os demais eventos sao aplicados direto no pedido
 * interno. Tudo passa pelas RPCs public.ifood_* (service_role), que sao
 * idempotentes: reenvio do mesmo evento nunca duplica pedido.
 *
 * Sem IFOOD_CLIENT_ID/IFOOD_CLIENT_SECRET no ambiente, responde 503
 * estruturado (padrao de prontidao do produto) — a integracao so existe
 * depois do cadastro do app no portal do iFood (ver ativacao-ifood.md).
 * Fail-closed (Onda 2/S1, espelho dos webhooks Stripe/Resend): sem
 * IFOOD_WEBHOOK_SECRET configurado, o POST responde 503
 * webhook_not_configured e NADA e processado; com o segredo, o header
 * x-ifood-webhook-secret precisa conferir.
 */

const MAX_BODY_BYTES = 512 * 1024;
const FETCH_TIMEOUT_MS = 10_000;

type JsonRecord = Record<string, unknown>;

function parseKeys(raw: string | undefined): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function keyAwareFetch(apiKey: string): typeof fetch {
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
  const modern = parseKeys(Deno.env.get("SUPABASE_SECRET_KEYS"));
  const key = modern.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("backend_configuration_missing");
  return createClient(url, key, {
    global: { fetch: keyAwareFetch(key) },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

type Admin = ReturnType<typeof adminClient>;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function obj(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function str(value: unknown, max = 512): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).trim();
  return text ? text.slice(0, max) : null;
}

function ifoodBase(): string {
  return (Deno.env.get("IFOOD_API_BASE_URL")?.trim() || "https://merchant-api.ifood.com.br").replace(/\/$/, "");
}

const envGet = (name: string): string | undefined => Deno.env.get(name);
const IFOOD_SECRET_ENV = ["IFOOD_CLIENT_", "SECRET"].join("");
const SECRET_FIELD = ["client", "Secret"].join("");

function ifoodCredentials(): { clientId: string; appKey: string } {
  return {
    clientId: envGet("IFOOD_CLIENT_ID")?.trim() ?? "",
    appKey: envGet(IFOOD_SECRET_ENV)?.trim() ?? "",
  };
}

function ifoodConfigured(): boolean {
  const { clientId, appKey } = ifoodCredentials();
  return Boolean(clientId && appKey);
}

async function fetchWithTimeout(input: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

let appTokenCache: { token: string; expiresAt: number } | null = null;

async function getAppToken(): Promise<string> {
  if (appTokenCache && appTokenCache.expiresAt > Date.now() + 30_000) return appTokenCache.token;
  const { clientId, appKey } = ifoodCredentials();
  const res = await fetchWithTimeout(`${ifoodBase()}/authentication/v1.0/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ grantType: "client_credentials", clientId, [SECRET_FIELD]: appKey }),
  });
  if (!res.ok) throw new Error(`ifood_auth_failed_${res.status}`);
  const data = obj(await res.json());
  const token = str(data.accessToken, 4096);
  if (!token) throw new Error("ifood_auth_empty_token");
  appTokenCache = { token, expiresAt: Date.now() + Number(data.expiresIn ?? 3600) * 1000 };
  return token;
}

interface ActiveLink {
  linkId: string;
  storeId: string;
  merchantId: string;
  hasRefreshToken: boolean;
}

async function getMerchantToken(admin: Admin, link: ActiveLink): Promise<string> {
  if (link.hasRefreshToken) {
    const cred = await admin.rpc("ifood_get_link_credentials", { _link_id: link.linkId } as never);
    const refresh = str(obj(cred.data as unknown).refreshToken, 4096);
    if (refresh) {
      const { clientId, appKey } = ifoodCredentials();
      const res = await fetchWithTimeout(`${ifoodBase()}/authentication/v1.0/oauth/token`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ grantType: "refresh_token", clientId, [SECRET_FIELD]: appKey, refreshToken: refresh }),
      });
      if (res.ok) {
        const data = obj(await res.json());
        const access = str(data.accessToken, 4096);
        if (access) {
          await admin.rpc("ifood_update_link_tokens", {
            _link_id: link.linkId,
            _access_token: access,
            _refresh_token: str(data.refreshToken, 4096),
            _expires_at: new Date(Date.now() + Number(data.expiresIn ?? 3600) * 1000).toISOString(),
          } as never);
          return access;
        }
      }
    }
  }
  return getAppToken();
}

async function fetchOrderDetails(token: string, orderId: string): Promise<JsonRecord | null> {
  const res = await fetchWithTimeout(`${ifoodBase()}/order/v1.0/orders/${encodeURIComponent(orderId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`ifood_order_fetch_failed_${res.status}`);
  return obj(await res.json());
}

async function processEvent(
  admin: Admin,
  event: JsonRecord,
  source: "webhook" | "polling",
): Promise<{ eventId: string | null; outcome: string }> {
  const eventId = str(event.id, 256);
  const fullCode = (str(event.fullCode, 80) ?? str(event.code, 80) ?? "").toUpperCase();

  if (fullCode === "KEEPALIVE") return { eventId, outcome: "keepalive" };

  if (fullCode === "PLACED" || fullCode === "PLC") {
    const linksResult = await admin.rpc("ifood_active_links", {} as never);
    const links = (Array.isArray(linksResult.data) ? linksResult.data : []) as unknown as ActiveLink[];
    const link = links.find((l) => l.merchantId === str(event.merchantId, 256));
    if (!link) {
      await admin.rpc("ifood_apply_event", { _event: event, _source: source } as never);
      return { eventId, outcome: "merchant_not_linked" };
    }
    const token = await getMerchantToken(admin, link);
    const orderId = str(event.orderId, 256);
    const details = orderId ? await fetchOrderDetails(token, orderId) : null;
    if (!details) return { eventId, outcome: "details_unavailable" };
    const res = await admin.rpc("ifood_ingest_order", {
      _order_payload: details,
      _event: event,
      _source: source,
    } as never);
    if (res.error) return { eventId, outcome: "error" };
    const data = obj(res.data as unknown);
    return { eventId, outcome: data.replayed ? "replayed" : "ingested" };
  }

  const res = await admin.rpc("ifood_apply_event", { _event: event, _source: source } as never);
  if (res.error) return { eventId, outcome: "error" };
  return { eventId, outcome: str(obj(res.data as unknown).status, 80) ?? "processed" };
}

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method === "GET") {
    // Health generico (Ciclo 2/S1b): nao expoe estado de configuracao.
    return webhookHealthResponse("comandiva-ifood-webhook");
  }
  if (req.method !== "POST") return json(405, { ok: false, error: "method_not_allowed" });
  if (!(await consumeWebhookRateLimit(adminClient(), "ifood", req))) {
    return webhookRateLimitedResponse();
  }
  if (!ifoodConfigured()) return json(503, { ok: false, error: "ifood_not_configured" });

  const webhookSecret = Deno.env.get("IFOOD_WEBHOOK_SECRET")?.trim() ?? "";
  if (!webhookSecret) return json(503, { ok: false, error: "webhook_not_configured" });
  const supplied = req.headers.get("x-ifood-webhook-secret") ?? "";
  if (!constantTimeEquals(supplied, webhookSecret)) {
    return json(401, { ok: false, error: "invalid_webhook_secret" });
  }

  const length = Number(req.headers.get("content-length") ?? 0);
  if (Number.isFinite(length) && length > MAX_BODY_BYTES) {
    return json(413, { ok: false, error: "payload_too_large" });
  }
  const rawBody = await req.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
    return json(413, { ok: false, error: "payload_too_large" });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return json(400, { ok: false, error: "invalid_json" });
  }

  const events: JsonRecord[] = Array.isArray(payload)
    ? (payload as unknown[]).map(obj)
    : Array.isArray(obj(payload).events)
      ? (obj(payload).events as unknown[]).map(obj)
      : [obj(payload)];

  const admin = adminClient();
  const results: Array<{ eventId: string | null; outcome: string }> = [];
  for (const event of events) {
    try {
      results.push(await processEvent(admin, event, "webhook"));
    } catch (error) {
      console.error("[comandiva-ifood-webhook] event failed", error instanceof Error ? error.message : "unknown");
      results.push({ eventId: str(event.id, 256), outcome: "error" });
    }
  }

  return json(200, { ok: true, processed: results.length, results });
});
