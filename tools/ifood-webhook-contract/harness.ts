// Contract test harness for supabase/functions/comandiva-ifood-webhook.
//
// Runs the REAL edge-function handler in-process under Deno, hermetically:
// - Deno.serve is captured before importing the function, so no port is opened;
// - the Supabase JS client is replaced by an in-memory stub (import_map.json),
//   so no network and no live database are involved;
// - the process is started WITHOUT --allow-net, so any accidental outbound
//   call from the handler would fail loudly instead of leaking a request.
//
// The contract under test is the one implemented in index.ts (Lote H + the
// fail-closed hardening of Ciclo 1 / Lote S1):
// - POST without IFOOD_CLIENT_ID/IFOOD_CLIENT_SECRET -> 503 ifood_not_configured
// - POST configured but without IFOOD_WEBHOOK_SECRET  -> 503 webhook_not_configured
// - POST with missing/wrong x-ifood-webhook-secret    -> 401 invalid_webhook_secret
// - POST with valid secret and malformed JSON         -> 400 invalid_json
// - POST with valid secret and body > 512 KiB         -> 413 payload_too_large
// - POST with valid secret and a valid event          -> 200, event applied
//   through the ifood_* RPCs (KEEPALIVE short-circuits with no RPC at all)
// - POST when the shared webhook guard's rate limit is exhausted
//   (Ciclo 2/S1b, _shared/webhook-guard.ts)            -> 429 rate_limited
// - GET (any configuration state)                     -> 200 generic health
//   { ok, service } — never exposes configuration state (Ciclo 2/S1b)

const g = globalThis as unknown as {
  Deno: {
    serve: (handler: (req: Request) => Promise<Response>) => unknown;
    env: {
      get(name: string): string | undefined;
      set(name: string, value: string): void;
      delete(name: string): void;
    };
  };
  __ifoodRpcCalls?: Array<{ name: string; args: Record<string, unknown> }>;
  __ifoodRateLimited?: boolean;
};

let handler: ((req: Request) => Promise<Response>) | null = null;
g.Deno.serve = (h) => {
  handler = h;
  return { shutdown: () => undefined };
};

await import("../../supabase/functions/comandiva-ifood-webhook/index.ts");
if (!handler) throw new Error("webhook handler was not registered via Deno.serve");
const handle: (req: Request) => Promise<Response> = handler;

const WEBHOOK_SECRET = "contract-test-webhook-secret";
const BASE_ENV: Record<string, string> = {
  IFOOD_CLIENT_ID: "contract-test-client-id",
  IFOOD_CLIENT_SECRET: "contract-test-client-secret",
  IFOOD_WEBHOOK_SECRET: WEBHOOK_SECRET,
  SUPABASE_URL: "https://stub.invalid",
  SUPABASE_SERVICE_ROLE_KEY: "stub-service-role-key",
};
const MANAGED_KEYS = [
  "IFOOD_CLIENT_ID",
  "IFOOD_CLIENT_SECRET",
  "IFOOD_WEBHOOK_SECRET",
  "IFOOD_API_BASE_URL",
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_SECRET_KEYS",
];

function setEnv(overrides: Record<string, string>): void {
  for (const key of MANAGED_KEYS) g.Deno.env.delete(key);
  for (const [key, value] of Object.entries(overrides)) g.Deno.env.set(key, value);
  if (g.__ifoodRpcCalls) g.__ifoodRpcCalls.length = 0;
  g.__ifoodRateLimited = false;
}

function rpcCalls(): Array<{ name: string; args: Record<string, unknown> }> {
  return g.__ifoodRpcCalls ?? [];
}

// Application RPCs only: every POST also consumes one rate-limit credit via
// consume_edge_rate_limit (webhook guard, Ciclo 2/S1b) before anything else.
function appCalls(): Array<{ name: string; args: Record<string, unknown> }> {
  return rpcCalls().filter((c) => c.name !== "consume_edge_rate_limit");
}

// The Supabase platform env is always present in the real Edge runtime, even
// when the iFood integration itself is not configured at all.
const PLATFORM_ENV: Record<string, string> = {
  SUPABASE_URL: BASE_ENV.SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: BASE_ENV.SUPABASE_SERVICE_ROLE_KEY,
};

function post(body: string, headers: Record<string, string> = {}): Request {
  return new Request("https://webhook.stub/", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
}

const authed = { "x-ifood-webhook-secret": WEBHOOK_SECRET };

let passed = 0;
let failed = 0;
function check(name: string, condition: boolean, detail: string): void {
  if (condition) {
    passed++;
    console.log(`ok - ${name}`);
  } else {
    failed++;
    console.error(`FAIL - ${name}: ${detail}`);
  }
}

async function bodyJson(res: Response): Promise<Record<string, unknown>> {
  return (await res.json()) as Record<string, unknown>;
}

// 1. No iFood configuration at all -> 503 ifood_not_configured (fail-closed).
setEnv({ ...PLATFORM_ENV });
{
  const res = await handle(post("{}"));
  const body = await bodyJson(res);
  check("no iFood env -> 503 ifood_not_configured", res.status === 503 && body.error === "ifood_not_configured", `status=${res.status} body=${JSON.stringify(body)}`);
}

// 2. iFood credentials present but IFOOD_WEBHOOK_SECRET missing -> 503
//    webhook_not_configured. This is the Ciclo 1 / Lote S1 fail-closed rule:
//    nothing is processed while the webhook secret is not configured.
setEnv({ ...PLATFORM_ENV, IFOOD_CLIENT_ID: BASE_ENV.IFOOD_CLIENT_ID, IFOOD_CLIENT_SECRET: BASE_ENV.IFOOD_CLIENT_SECRET });
{
  const res = await handle(post(JSON.stringify({ id: "evt-1", fullCode: "CONFIRMED" }), authed));
  const body = await bodyJson(res);
  check(
    "no webhook secret -> 503 webhook_not_configured",
    res.status === 503 && body.error === "webhook_not_configured" && appCalls().length === 0,
    `status=${res.status} body=${JSON.stringify(body)} rpc=${rpcCalls().length}`,
  );
}

// 3. Secret configured, header missing -> 401 invalid_webhook_secret.
setEnv(BASE_ENV);
{
  const res = await handle(post(JSON.stringify({ id: "evt-1", fullCode: "CONFIRMED" })));
  const body = await bodyJson(res);
  check("missing secret header -> 401", res.status === 401 && body.error === "invalid_webhook_secret" && appCalls().length === 0, `status=${res.status} body=${JSON.stringify(body)}`);
}

// 4. Secret configured, header wrong -> 401 invalid_webhook_secret.
setEnv(BASE_ENV);
{
  const res = await handle(post(JSON.stringify({ id: "evt-1", fullCode: "CONFIRMED" }), { "x-ifood-webhook-secret": "wrong-secret-value" }));
  const body = await bodyJson(res);
  check("wrong secret header -> 401", res.status === 401 && body.error === "invalid_webhook_secret" && appCalls().length === 0, `status=${res.status} body=${JSON.stringify(body)}`);
}

// 5. Valid secret + malformed JSON -> 400 invalid_json.
setEnv(BASE_ENV);
{
  const res = await handle(post("{not json", authed));
  const body = await bodyJson(res);
  check("malformed JSON -> 400 invalid_json", res.status === 400 && body.error === "invalid_json", `status=${res.status} body=${JSON.stringify(body)}`);
}

// 6. Valid secret + body above 512 KiB -> 413 payload_too_large.
setEnv(BASE_ENV);
{
  const res = await handle(post(JSON.stringify({ id: "evt-big", fullCode: "CONFIRMED", pad: "x".repeat(600 * 1024) }), authed));
  const body = await bodyJson(res);
  check("oversized body -> 413 payload_too_large", res.status === 413 && body.error === "payload_too_large", `status=${res.status} body=${JSON.stringify(body)}`);
}

// 7. Valid secret + KEEPALIVE event -> 200, outcome keepalive, no RPC called.
setEnv(BASE_ENV);
{
  const res = await handle(post(JSON.stringify({ id: "evt-keepalive", fullCode: "KEEPALIVE" }), authed));
  const body = await bodyJson(res);
  const results = body.results as Array<{ eventId: string; outcome: string }>;
  check(
    "KEEPALIVE -> 200 keepalive without application RPC",
    res.status === 200 && body.ok === true && body.processed === 1 && results?.[0]?.outcome === "keepalive" && appCalls().length === 0,
    `status=${res.status} body=${JSON.stringify(body)} rpc=${JSON.stringify(rpcCalls())}`,
  );
}

// 8. Valid secret + regular event -> 200, applied via ifood_apply_event RPC
//    with _source="webhook" and the original event payload.
setEnv(BASE_ENV);
{
  const event = { id: "evt-confirmed", fullCode: "CONFIRMED", orderId: "order-123", merchantId: "merchant-9" };
  const res = await handle(post(JSON.stringify(event), authed));
  const body = await bodyJson(res);
  const results = body.results as Array<{ eventId: string; outcome: string }>;
  const calls = appCalls();
  const applied = calls.find((c) => c.name === "ifood_apply_event");
  check(
    "CONFIRMED event -> 200 applied via ifood_apply_event",
    res.status === 200 &&
      body.processed === 1 &&
      results?.[0]?.eventId === "evt-confirmed" &&
      results?.[0]?.outcome === "applied" &&
      calls.length === 1 &&
      applied?.args._source === "webhook" &&
      (applied?.args._event as { id?: string })?.id === "evt-confirmed",
    `status=${res.status} body=${JSON.stringify(body)} rpc=${JSON.stringify(calls)}`,
  );
}

// 9. Valid secret + batch {events:[...]} -> 200, both events processed.
setEnv(BASE_ENV);
{
  const payload = {
    events: [
      { id: "evt-batch-keepalive", fullCode: "KEEPALIVE" },
      { id: "evt-batch-confirmed", fullCode: "CONFIRMED", orderId: "order-456" },
    ],
  };
  const res = await handle(post(JSON.stringify(payload), authed));
  const body = await bodyJson(res);
  check(
    "batch {events:[...]} -> 200 processed=2",
    res.status === 200 && body.processed === 2 && rpcCalls().filter((c) => c.name === "ifood_apply_event").length === 1,
    `status=${res.status} body=${JSON.stringify(body)} rpc=${JSON.stringify(rpcCalls())}`,
  );
}

// 10. GET health is generic (Ciclo 2/S1b): always 200 { ok, service } and
//     NEVER exposes configuration state (no `configured` field), whether or
//     not the integration is configured. POST stays fail-closed (cases 1-2).
setEnv({});
{
  const res = await handle(new Request("https://webhook.stub/", { method: "GET" }));
  const body = await bodyJson(res);
  check(
    "GET unconfigured -> 200 generic health",
    res.status === 200 && body.ok === true && body.service === "comandiva-ifood-webhook" && !("configured" in body),
    `status=${res.status} body=${JSON.stringify(body)}`,
  );
}
setEnv(BASE_ENV);
{
  const res = await handle(new Request("https://webhook.stub/", { method: "GET" }));
  const body = await bodyJson(res);
  check(
    "GET configured -> 200 generic health",
    res.status === 200 && body.ok === true && body.service === "comandiva-ifood-webhook" && !("configured" in body),
    `status=${res.status} body=${JSON.stringify(body)}`,
  );
}

// 11. Unsupported method -> 405 method_not_allowed.
setEnv(BASE_ENV);
{
  const res = await handle(new Request("https://webhook.stub/", { method: "PUT" }));
  const body = await bodyJson(res);
  check("PUT -> 405 method_not_allowed", res.status === 405 && body.error === "method_not_allowed", `status=${res.status} body=${JSON.stringify(body)}`);
}

// 12. Rate limit exhausted (webhook guard, Ciclo 2/S1b) -> 429 rate_limited
//     with Retry-After, before any configuration/secret check or processing.
setEnv(BASE_ENV);
g.__ifoodRateLimited = true;
{
  const res = await handle(post(JSON.stringify({ id: "evt-rl", fullCode: "CONFIRMED" }), authed));
  const body = await bodyJson(res);
  check(
    "rate limited -> 429 rate_limited",
    res.status === 429 && body.error === "rate_limited" && res.headers.get("retry-after") === "60" && appCalls().length === 0,
    `status=${res.status} body=${JSON.stringify(body)} retry-after=${res.headers.get("retry-after")}`,
  );
}

console.log(`\niFood webhook contract: ${passed} passed, ${failed} failed.`);
if (failed > 0) throw new Error(`${failed} contract case(s) failed`);
