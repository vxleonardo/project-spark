import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.111.0";
import {
  consumeWebhookRateLimit,
  webhookRateLimitedResponse,
} from "../_shared/webhook-guard.ts";

const MAX_BODY_BYTES = 128 * 1024;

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

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

Deno.serve(async (req: Request) => {
  // Public provider callback. This onboarding/QA version intentionally performs
  // no business-data mutation until Wamini's authenticity contract is wired.
  if (req.method === "GET" || req.method === "HEAD") {
    if (req.method === "HEAD") return new Response(null, { status: 200, headers: { "cache-control": "no-store" } });
    return json(200, { ok: true, service: "comandiva-wamini-webhook", ready: true });
  }

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET,HEAD,POST,OPTIONS",
        "access-control-allow-headers": "content-type,x-signature,x-webhook-signature",
        "access-control-max-age": "600",
      },
    });
  }

  if (req.method !== "POST") return json(405, { ok: false, error: "method_not_allowed" });

  // Rate limit proprio (Ciclo 2/S1b). Este endpoint e um ack sem mutacao
  // de negocio: se o backend do limitador nao estiver acessivel, nao
  // derruba o callback (fail-open so aqui, documentado).
  try {
    if (!(await consumeWebhookRateLimit(adminClient(), "wamini", req))) {
      return webhookRateLimitedResponse();
    }
  } catch {
    console.warn("[comandiva-wamini-webhook] rate limit check unavailable");
  }

  const contentLength = Number(req.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return json(413, { ok: false, error: "payload_too_large" });
  }

  let raw = "";
  try {
    raw = await req.text();
  } catch {
    return json(400, { ok: false, error: "body_read_failed" });
  }
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return json(413, { ok: false, error: "payload_too_large" });
  }

  const contentType = req.headers.get("content-type")?.toLowerCase() ?? "";
  let parsed: unknown = null;
  if (raw.trim()) {
    if (contentType.includes("application/json") || raw.trimStart().startsWith("{") || raw.trimStart().startsWith("[")) {
      try { parsed = JSON.parse(raw); } catch { parsed = null; }
    }
  }

  // Log only non-sensitive envelope metadata; never echo or persist message body.
  const event = parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? String((parsed as Record<string, unknown>).event ?? (parsed as Record<string, unknown>).type ?? (parsed as Record<string, unknown>).key ?? "unknown").slice(0, 100)
    : "unknown";
  console.log("[comandiva-wamini-webhook] callback", {
    event,
    contentType: contentType.slice(0, 100) || null,
    bytes: new TextEncoder().encode(raw).byteLength,
    hasSignatureHeader: Boolean(req.headers.get("x-signature") || req.headers.get("x-webhook-signature")),
    userAgent: req.headers.get("user-agent")?.slice(0, 120) ?? null,
  });

  // Provider acknowledgement only. Processing remains fail-closed until webhook
  // authenticity can be verified from an official Wamini contract/secret.
  return json(200, { ok: true, received: true });
});
