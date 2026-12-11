/**
 * CORS restrito das rotas públicas da vitrine.
 *
 * Todos os chamadores dessas rotas são do próprio app (fetch relativo,
 * mesma origem). Não há consumidor cross-origin legítimo, então
 * `Access-Control-Allow-Origin: *` só servia para qualquer site ler
 * preço/produto/recomendações das lojas usando o navegador da vítima.
 *
 * Regra: reflete a origem somente quando ela é a própria origem da
 * requisição (mesmo host do Host/X-Forwarded-Host recebido). Qualquer
 * outra origem recebe a resposta sem header de CORS — o navegador
 * bloqueia a leitura cross-origin, e chamadas sem Origin (curl,
 * servidor-a-servidor) seguem funcionando normalmente.
 */
export function publicCorsHeaders(
  request: Request,
  init: { methods: string; cacheControl: string },
): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": init.methods,
    "Access-Control-Allow-Headers": "content-type",
    "Cache-Control": init.cacheControl,
    Vary: "Origin",
  };

  const origin = request.headers.get("origin");
  if (!origin) return headers;

  try {
    const originHost = new URL(origin).host;
    const requestHost =
      request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
    if (originHost && requestHost && originHost === requestHost.split(",")[0]?.trim()) {
      headers["Access-Control-Allow-Origin"] = origin;
    }
  } catch {
    // Origin malformada: não reflete nada.
  }

  return headers;
}
