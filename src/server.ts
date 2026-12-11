import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set("x-content-type-options", "nosniff");
  headers.set("referrer-policy", "strict-origin-when-cross-origin");
  headers.set(
    "permissions-policy",
    "camera=(), microphone=(), payment=(), geolocation=(self)",
  );
  headers.set(
    "strict-transport-security",
    "max-age=31536000; includeSubDomains",
  );
  // CSP conservadora (Onda 2/S1): so as diretivas que nao quebram o app
  // nem o preview do editor Lovable (frame-ancestors inclui lovable.dev).
  // default-src restritivo fica como follow-up: exige inventario de
  // origens (Supabase, Fonts, Stripe) para nao quebrar em silencio.
  headers.set(
    "content-security-policy",
    "object-src 'none'; base-uri 'self'; frame-ancestors 'self' https://lovable.dev https://*.lovable.dev",
  );
  // CSP estrita em Report-Only (Perfeicao C2/C1): NAO bloqueia nada —
  // so coleta violacoes reais em /api/csp-report antes de um futuro
  // endurecimento da politica vigente acima. Excecoes derivadas do
  // codigo: Supabase (REST/Auth/Storage/Realtime https+wss), imagens
  // do Storage + data:/blob: (previews via URL.createObjectURL),
  // scripts/estilos inline (bootstrap do Supabase, tema e hidratacao
  // do TanStack — migrar pra nonce e o passo seguinte ao endurecer).
  // Fontes sao self-hosted (public/fonts), logo font-src 'self'.
  // frame-ancestors fica de fora aqui: ja vale na politica enforced.
  headers.set(
    "content-security-policy-report-only",
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://*.supabase.co",
      "font-src 'self'",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
      "media-src 'self' blob: data: https://*.supabase.co",
      "worker-src 'self' blob:",
      "frame-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "report-uri /api/csp-report",
    ].join("; "),
  );

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function catastrophicErrorResponse(): Response {
  return withSecurityHeaders(
    new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    }),
  );
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return catastrophicErrorResponse();
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return withSecurityHeaders(await normalizeCatastrophicSsrResponse(response));
    } catch (error) {
      console.error(error);
      return catastrophicErrorResponse();
    }
  },
};
