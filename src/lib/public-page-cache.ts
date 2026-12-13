/**
 * Cache de borda das páginas públicas anônimas (landing e vitrine).
 *
 * O runtime publicado responde TODO documento com
 * `Cache-Control: no-cache, must-revalidate, max-age=0` — cada visita paga
 * o SSR completo (TTFB medido de 1,5–4,3 s no ar, com variância alta até
 * na página de login, assinatura de cold start do runtime). Estas duas
 * páginas são conteúdo público de leitura: o HTML do servidor alimenta o
 * head/SEO e a primeira pintura, e o cliente revalida os dados vivos
 * (loja/catálogo) pelas rotas públicas assim que monta — dado transacional
 * nunca depende deste HTML.
 *
 * A janela é a MESMA já usada pela rota pública de produto
 * (`/api/public/storefront/$slug/produtos/$productId`): navegador guarda
 * por 30 s, cache compartilhado (CDN) por 60 s e, vencido, a borda pode
 * servir a cópia por até 300 s enquanto revalida em segundo plano
 * (stale-while-revalidate) — a visita seguinte já recebe a versão nova.
 *
 * NUNCA usar em rota transacional ou com dado pessoal: carrinho, checkout,
 * pedido-enviado e acompanhar seguem sem este header (o acompanhar declara
 * `no-store` próprio) — o guardião de UX da vitrine reprova o vazamento.
 */
export const PUBLIC_PAGE_CACHE_CONTROL =
  "public, max-age=30, s-maxage=60, stale-while-revalidate=300";
