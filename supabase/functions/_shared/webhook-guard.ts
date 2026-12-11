// Guarda compartilhada dos webhooks publicos (Ciclo 2 / S1b).
//
// 1) Health generico: a resposta de "estou vivo" NAO pode revelar estado
//    de configuracao (se segredo X esta setado, qual env falta etc.) —
//    isso e mapa de ataque pra quem esta varrendo os endpoints. Quem
//    precisa de prontidao detalhada usa as funcoes *-readiness
//    autenticadas, nao o health do webhook.
// 2) Rate limit proprio por IP, reusando a RPC consume_edge_rate_limit
//    (lote 0066, mesmo padrao de comandiva-store-signup,
//    comandiva-email-readiness e cia.): janela fixa no banco, entao o
//    limite vale entre instancias da Edge Function. O limite e generoso
//    de proposito: rajadas reais de pedidos (iFood/Stripe/Meta em pico)
//    passam folgadas; o alvo e abuso/varredura. A chave usa hash do IP —
//    o IP cru nunca vira chave nem log.

export const WEBHOOK_RATE_LIMIT_MAX_REQUESTS_PER_WINDOW = 300;
export const WEBHOOK_RATE_LIMIT_WINDOW_SECONDS = 60;
export const WEBHOOK_RATE_LIMIT_RETRY_AFTER_SECONDS = WEBHOOK_RATE_LIMIT_WINDOW_SECONDS;

const CLIENT_IP_MAX_LENGTH = 64;
const CLIENT_IP_HASH_HEX_LENGTH = 24;

export interface WebhookRateLimitAdmin {
  rpc(
    fn: "consume_edge_rate_limit",
    args: { _key: string; _limit: number; _window_seconds: number },
  ): PromiseLike<{ data: unknown; error: unknown }>;
}

/** Health generico de webhook: vivo, sem nenhum detalhe de configuracao. */
export function webhookHealthResponse(service: string): Response {
  return new Response(JSON.stringify({ ok: true, service }), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

/** 429 padrao dos webhooks, com Retry-After em segundos. */
export function webhookRateLimitedResponse(): Response {
  return new Response(JSON.stringify({ ok: false, error: "rate_limited" }), {
    status: 429,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "retry-after": String(WEBHOOK_RATE_LIMIT_RETRY_AFTER_SECONDS),
    },
  });
}

export function webhookClientIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for") ?? "";
  const firstHop = forwarded.split(",")[0]?.trim() ?? "";
  if (firstHop) return firstHop.slice(0, CLIENT_IP_MAX_LENGTH);
  const direct = (req.headers.get("cf-connecting-ip") ?? req.headers.get("x-real-ip") ?? "").trim();
  return direct ? direct.slice(0, CLIENT_IP_MAX_LENGTH) : null;
}

async function sha256HexPrefix(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, CLIENT_IP_HASH_HEX_LENGTH);
}

/**
 * Consome 1 credito da janela do IP chamador no webhook `scope`.
 * Retorna false quando a janela estourou. Sem IP identificavel, usa um
 * balde compartilhado ("unknown") — nunca libera sem contar.
 * Erro da RPC = nao permitido (fail-closed, padrao da casa); os
 * provedores reais (iFood/Stripe/Meta/Resend) retentam com backoff.
 */
export async function consumeWebhookRateLimit(
  admin: WebhookRateLimitAdmin,
  scope: string,
  req: Request,
): Promise<boolean> {
  const ip = webhookClientIp(req);
  const bucket = ip ? `ip:${await sha256HexPrefix(ip)}` : "ip:unknown";
  const { data, error } = await admin.rpc("consume_edge_rate_limit", {
    _key: `webhook:${scope}:${bucket}`,
    _limit: WEBHOOK_RATE_LIMIT_MAX_REQUESTS_PER_WINDOW,
    _window_seconds: WEBHOOK_RATE_LIMIT_WINDOW_SECONDS,
  });
  return !error && data === true;
}
