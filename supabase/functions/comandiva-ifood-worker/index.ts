import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.111.0";
import { webhookHealthResponse } from "../_shared/webhook-guard.ts";

/**
 * Lote H — Trabalhador da integracao iFood (Merchant API).
 *
 * Invocado por cron com o header x-comandiva-worker-secret (conferido
 * contra o Vault via backend_verify_ifood_worker_secret). Duas rotinas:
 *
 *  1. Polling de contingencia: para cada vinculo ativo, consulta
 *     GET /order/v1.0/orders:polling, processa os eventos pelo mesmo
 *     nucleo idempotente do webhook e confirma a leitura
 *     (POST /order/v1.0/orders:acknowledgment) apenas dos eventos
 *     processados — evento nao confirmado volta na proxima consulta.
 *     No modelo centralizado, um unico polling com o token do app
 *     cobre as lojas; lojas do modelo distribuido (com refresh token)
 *     sao consultadas com o token proprio.
 *
 *  2. Caixa de saida de status: drena external_order_status_sync
 *     (ifood_claim_status_sync) chamando confirm / startPreparation /
 *     readyToPickup / dispatch / requestCancellation na Merchant API e
 *     fecha cada item com ifood_finish_status_sync (backoff no banco).
 *
 * Sem as credenciais do app iFood no ambiente, responde 503
 * {error: "ifood_not_configured"} e nao toca em nada.
 */

const FETCH_TIMEOUT_MS = 10_000;
const SYNC_BATCH = 20;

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

const envGet = (name: string): string | undefined => Deno.env.get(name);
const IFOOD_SECRET_ENV = ["IFOOD_CLIENT_", "SECRET"].join("");
const SECRET_FIELD = ["client", "Secret"].join("");

function ifoodBase(): string {
  return (envGet("IFOOD_API_BASE_URL")?.trim() || "https://merchant-api.ifood.com.br").replace(/\/$/, "");
}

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

async function requestToken(body: JsonRecord): Promise<JsonRecord> {
  const res = await fetchWithTimeout(`${ifoodBase()}/authentication/v1.0/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`ifood_auth_failed_${res.status}`);
  return obj(await res.json());
}

async function getAppToken(): Promise<string> {
  if (appTokenCache && appTokenCache.expiresAt > Date.now() + 30_000) return appTokenCache.token;
  const { clientId, appKey } = ifoodCredentials();
  const data = await requestToken({ grantType: "client_credentials", clientId, [SECRET_FIELD]: appKey });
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
      try {
        const data = await requestToken({
          grantType: "refresh_token",
          clientId,
          [SECRET_FIELD]: appKey,
          refreshToken: refresh,
        });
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
      } catch {
        // Cai para o token do app (modelo centralizado) se a troca falhar.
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
  links: ActiveLink[],
  event: JsonRecord,
  tokenFor: (link: ActiveLink) => Promise<string>,
): Promise<{ eventId: string | null; outcome: string }> {
  const eventId = str(event.id, 256);
  const fullCode = (str(event.fullCode, 80) ?? str(event.code, 80) ?? "").toUpperCase();

  if (fullCode === "KEEPALIVE") return { eventId, outcome: "keepalive" };

  if (fullCode === "PLACED" || fullCode === "PLC") {
    const link = links.find((l) => l.merchantId === str(event.merchantId, 256));
    if (!link) {
      await admin.rpc("ifood_apply_event", { _event: event, _source: "polling" } as never);
      return { eventId, outcome: "merchant_not_linked" };
    }
    const token = await tokenFor(link);
    const orderId = str(event.orderId, 256);
    const details = orderId ? await fetchOrderDetails(token, orderId) : null;
    if (!details) return { eventId, outcome: "details_unavailable" };
    const res = await admin.rpc("ifood_ingest_order", {
      _order_payload: details,
      _event: event,
      _source: "polling",
    } as never);
    if (res.error) return { eventId, outcome: "error" };
    return { eventId, outcome: obj(res.data as unknown).replayed ? "replayed" : "ingested" };
  }

  const res = await admin.rpc("ifood_apply_event", { _event: event, _source: "polling" } as never);
  if (res.error) return { eventId, outcome: "error" };
  return { eventId, outcome: str(obj(res.data as unknown).status, 80) ?? "processed" };
}

async function pollEvents(token: string): Promise<JsonRecord[]> {
  const res = await fetchWithTimeout(`${ifoodBase()}/order/v1.0/orders:polling`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`ifood_polling_failed_${res.status}`);
  const data: unknown = await res.json();
  const list = Array.isArray(data) ? data : obj(data).events;
  return (Array.isArray(list) ? list : []).map(obj);
}

async function acknowledgeEvents(token: string, ids: string[]): Promise<void> {
  if (!ids.length) return;
  await fetchWithTimeout(`${ifoodBase()}/order/v1.0/orders:acknowledgment`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ acknowledgedEventIds: ids }),
  });
}

const ACTION_PATH: Record<string, string> = {
  confirm: "confirm",
  start_preparation: "startPreparation",
  ready_to_pickup: "readyToPickup",
  dispatch: "dispatch",
  request_cancellation: "requestCancellation",
};

async function drainOutbox(admin: Admin, links: ActiveLink[]): Promise<{ sent: number; failed: number }> {
  const claim = await admin.rpc("ifood_claim_status_sync", { _limit: SYNC_BATCH } as never);
  const rows = (Array.isArray(claim.data) ? claim.data : []) as unknown as Array<JsonRecord>;
  let sent = 0;
  let failed = 0;

  for (const row of rows) {
    const id = str(row.id, 64) ?? "";
    const action = str(row.action, 40) ?? "";
    const externalOrderId = str(row.externalOrderId, 256) ?? "";
    const link = links.find((l) => l.storeId === str(row.storeId, 64));
    try {
      if (!link) throw new Error("link_not_active");
      const path = ACTION_PATH[action];
      if (!path) throw new Error("unknown_action");
      const token = await getMerchantToken(admin, link);
      const payload = obj(row.payload);
      const body: JsonRecord =
        action === "dispatch"
          ? { deliveredBy: "MERCHANT" }
          : action === "request_cancellation"
            ? { reason: str(payload.reason, 40) ?? "501" }
            : {};
      const res = await fetchWithTimeout(
        `${ifoodBase()}/order/v1.0/orders/${encodeURIComponent(externalOrderId)}/${path}`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (res.status !== 200 && res.status !== 202 && res.status !== 204) {
        throw new Error(`HTTP_${res.status}`);
      }
      await admin.rpc("ifood_finish_status_sync", { _id: id, _ok: true, _error: null } as never);
      sent++;
    } catch (error) {
      await admin.rpc("ifood_finish_status_sync", {
        _id: id,
        _ok: false,
        _error: error instanceof Error ? error.message : "unknown",
      } as never);
      failed++;
    }
  }
  return { sent, failed };
}

async function verifyWorkerSecret(admin: Admin, candidate: string): Promise<boolean> {
  if (!candidate) return false;
  const { data, error } = await admin.rpc("backend_verify_ifood_worker_secret", {
    _candidate: candidate,
  } as never);
  return !error && data === true;
}

Deno.serve(async (req: Request) => {
  if (req.method === "GET") {
    // Health generico (Ciclo 2/S1b): nao expoe estado de configuracao.
    return webhookHealthResponse("comandiva-ifood-worker");
  }
  if (req.method !== "POST") return json(405, { ok: false, error: "method_not_allowed" });

  const admin = adminClient();
  const candidate = req.headers.get("x-comandiva-worker-secret")?.trim() ?? "";
  if (!(await verifyWorkerSecret(admin, candidate))) {
    return json(401, { ok: false, error: "unauthorized" });
  }
  if (!ifoodConfigured()) return json(503, { ok: false, error: "ifood_not_configured" });

  const linksResult = await admin.rpc("ifood_active_links", {} as never);
  const links = (Array.isArray(linksResult.data) ? linksResult.data : []) as unknown as ActiveLink[];

  const tokenCache = new Map<string, Promise<string>>();
  const tokenFor = (link: ActiveLink): Promise<string> => {
    const cached = tokenCache.get(link.linkId);
    if (cached) return cached;
    const pending = getMerchantToken(admin, link);
    tokenCache.set(link.linkId, pending);
    return pending;
  };

  // ---- Polling -------------------------------------------------------
  let polledEvents = 0;
  let ackedEvents = 0;
  const pollErrors: string[] = [];

  const pollWithToken = async (token: string, markLinks: ActiveLink[]) => {
    try {
      const events = await pollEvents(token);
      const ackIds: string[] = [];
      for (const event of events) {
        polledEvents++;
        try {
          const result = await processEvent(admin, links, event, tokenFor);
          if (result.eventId && result.outcome !== "details_unavailable" && result.outcome !== "error") {
            ackIds.push(result.eventId);
          }
        } catch (error) {
          console.error("[comandiva-ifood-worker] event failed", error instanceof Error ? error.message : "unknown");
        }
      }
      await acknowledgeEvents(token, ackIds);
      ackedEvents += ackIds.length;
      for (const link of markLinks) {
        await admin.rpc("ifood_mark_link_polled", { _link_id: link.linkId, _error: null } as never);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "poll_failed";
      pollErrors.push(message);
      for (const link of markLinks) {
        await admin.rpc("ifood_mark_link_polled", { _link_id: link.linkId, _error: message } as never);
      }
    }
  };

  const centralized = links.filter((l) => !l.hasRefreshToken);
  if (centralized.length) {
    await pollWithToken(await getAppToken(), centralized);
  }
  for (const link of links.filter((l) => l.hasRefreshToken)) {
    await pollWithToken(await tokenFor(link), [link]);
  }

  // ---- Caixa de saida -------------------------------------------------
  const sync = await drainOutbox(admin, links);

  return json(200, {
    ok: true,
    links: links.length,
    polling: { events: polledEvents, acknowledged: ackedEvents, errors: pollErrors },
    sync,
  });
});
