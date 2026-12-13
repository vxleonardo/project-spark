// Guardião de UX da vitrine — escopo e limites (Ciclo 3, P2-Código):
// guardião de PRESENÇA/ESTRUTURA, não teste de comportamento. Os
// marcadores por string provam que componentes e invariantes críticos
// continuam ligados nas rotas certas; comportamento é provado pelo
// smoke de rotas, pelos retestes E2E e pelas conferências visuais do
// Programa Perfeição. Verificações que comparam CONJUNTOS (allowlists
// de RPC, chave pública × projeto esperado, dimensões de imagem) já são
// estruturais e não dependem de formatação.
import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";

const root = process.cwd();
const checks = [
  {
    path: "src/routes/loja/$slug/index.tsx",
    markers: [
      "<OrderingContextBar",
      "<CartBar",
      "<ProductConfigurator",
      'aria-label="Buscar no cardápio"',
    ],
    reason: "vitrine pública precisa preservar contexto, busca, configuração do item e acesso ao carrinho",
  },
  {
    path: "src/components/storefront/ProductConfigurator.tsx",
    markers: [
      "/preco",
      "price?.ok",
      "pendingGroups",
      "size-11",
      "Adicionar ao carrinho",
    ],
    reason: "configurador precisa validar escolhas, cotar no servidor e manter controles móveis adequados",
  },
  {
    path: "src/components/storefront/CartBar.tsx",
    markers: [
      "minimumOrderMet",
      "hasBlockingIssues",
      'to="/loja/$slug/carrinho"',
    ],
    reason: "barra do carrinho precisa antecipar bloqueios e levar à revisão",
  },
  {
    path: "src/routes/loja/$slug/carrinho.tsx",
    markers: [
      "cart.revalidate",
      "cart.canCheckout",
      'to: "/loja/$slug/checkout"',
      "priceChanges",
    ],
    reason: "carrinho precisa recotizar, sinalizar mudanças e bloquear checkout inválido",
  },
  {
    path: "src/routes/loja/$slug/checkout.tsx",
    markers: [
      "postOrder",
      "currentIdempotencyKey",
      "saveReceipt",
      "cart.canCheckout",
    ],
    reason: "checkout precisa permanecer autoritativo, idempotente e rastreável",
  },
  {
    path: "src/routes/loja/$slug/pedido-enviado.tsx",
    markers: [
      "trackingToken",
      "Acompanhar pedido",
      "readReceipt",
    ],
    reason: "confirmação deve entregar acompanhamento sem depender de conta",
  },
  {
    path: "src/routes/loja/$slug/acompanhar.tsx",
    markers: [
      "window.location.hash",
      "replaceState",
      "useOrderTracking",
      '"Cache-Control": "no-store"',
    ],
    reason: "rastreamento deve manter o segredo fora da URL persistente e nunca ser cacheado",
  },
  {
    path: "src/lib/storefront-head.functions.ts",
    markers: ["catalogPromise", "await catalogPromise"],
    reason:
      "loja e catalogo do head precisam disparar em paralelo; voltar a sequencial reintroduz uma onda extra no TTFB do SSR da vitrine (rodada 06:36 de 12/12)",
  },
  {
    path: "src/routes/loja/$slug/route.tsx",
    markers: ["resolveResponsiveDefaultBanner", "imageSrcSet", "imageSizes"],
    reason:
      "preload da capa padrao precisa espelhar o srcSet WebP do <img>; preloadar o PNG cru baixava ~1,9 MB e disputava banda com o LCP (Lighthouse de producao, rodada 03:36 de 12/12)",
  },
];

const violations = [];
for (const check of checks) {
  const absolute = join(root, check.path);
  const source = await readFile(absolute, "utf8");
  for (const marker of check.markers) {
    if (!source.includes(marker)) {
      violations.push(`${relative(root, absolute)}: faltando ${JSON.stringify(marker)} — ${check.reason}`);
    }
  }
}

// CORS das rotas públicas nunca pode voltar a ser curinga: os chamadores
// são same-origin e a reflexão de origem mora em public-cors.server.ts.
// A detecção é por regex tolerante a formatação (aspas simples/duplas/
// crase, espaços, quebra de linha): a string exata anterior deixava
// passar qualquer variante reformatada do mesmo defeito.
const WILDCARD_CORS_PATTERN =
  /["'`]Access-Control-Allow-Origin["'`]\s*:\s*["'`]\*["'`]/;
async function scanForWildcardCors(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await scanForWildcardCors(full);
    else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      const source = await readFile(full, "utf8");
      if (WILDCARD_CORS_PATTERN.test(source)) {
        violations.push(
          `${relative(root, full)}: CORS curinga proibido — use publicCorsHeaders de @/lib/public-cors.server`,
        );
      }
    }
  }
}
await scanForWildcardCors(join(root, "src/routes/api"));

// As duas allowlists de RPC pública (fachada do app × Edge) precisam ser
// IDÊNTICAS: uma RPC fora de qualquer uma delas falha deterministicamente
// no servidor e a superfície degrada em silêncio (Ciclo 3: recomendações
// 503, promoções nunca aplicadas, avaliações públicas quebradas).
function extractRpcSet(source, anchor) {
  const start = source.indexOf(anchor);
  if (start < 0) return null;
  const open = source.indexOf("[", start);
  const close = source.indexOf("]", open);
  if (open < 0 || close < 0) return null;
  return new Set([...source.slice(open, close).matchAll(/"([a-z0-9_]+)"/g)].map((m) => m[1]));
}
const clientSource = await readFile(join(root, "src/integrations/supabase/client.server.ts"), "utf8");
const edgeSource = await readFile(join(root, "supabase/functions/pediu-backend-api/index.ts"), "utf8");
const clientSet = extractRpcSet(clientSource, "EDGE_RPC_ALLOWLIST");
const edgeSet = extractRpcSet(edgeSource, "PUBLIC_RPCS");
if (!clientSet || !edgeSet) {
  violations.push("allowlists de RPC pública não encontradas (EDGE_RPC_ALLOWLIST / PUBLIC_RPCS)");
} else {
  for (const name of clientSet) {
    if (!edgeSet.has(name)) {
      violations.push(`RPC ${name} está na allowlist do app mas NÃO na PUBLIC_RPCS da Edge pediu-backend-api`);
    }
  }
  for (const name of edgeSet) {
    if (!clientSet.has(name)) {
      violations.push(`RPC ${name} está na PUBLIC_RPCS da Edge mas NÃO na allowlist do app (client.server.ts)`);
    }
  }
  // RPCs públicas chamadas via supabaseAdmin que já quebraram por ausência
  // nas listas — nunca podem sair de nenhuma das duas.
  for (const required of [
    "storefront_product_recommendations",
    "storefront_price_with_promotions",
    "storefront_catalog_enrichment",
    "storefront_review_summary",
    "get_public_order_review_state",
    "submit_store_order_review",
  ]) {
    if (!clientSet.has(required) || !edgeSet.has(required)) {
      violations.push(`RPC pública ${required} precisa estar nas DUAS allowlists (app + Edge)`);
    }
  }
}

// O cliente público gerado (client.ts) é a FONTE ÚNICA do valor da chave
// pública do navegador (o middleware em src/start.ts lê a chave da própria
// instância), mas o arquivo é regenerado pela sincronização externa: se uma
// regeneração trouxer outro projeto ou uma chave que não é pública/anon, o
// app quebra em silêncio (mesma classe do P0-1 do Ciclo 2). Este guardião
// exige que client.ts concorde com o projeto esperado de public-config.ts.
const generatedClientSource = await readFile(
  join(root, "src/integrations/supabase/client.ts"),
  "utf8",
);
const publicConfigSource = await readFile(
  join(root, "src/integrations/supabase/public-config.ts"),
  "utf8",
);
const expectedRef = publicConfigSource.match(
  /EXPECTED_SUPABASE_PROJECT_REF\s*=\s*"([^"]+)"/,
)?.[1];
const generatedUrl = generatedClientSource.match(/SUPABASE_URL\s*=\s*"([^"]+)"/)?.[1];
const generatedKey = generatedClientSource.match(
  /SUPABASE_PUBLISHABLE_KEY\s*=\s*"([^"]+)"/,
)?.[1];
if (!expectedRef) {
  violations.push("EXPECTED_SUPABASE_PROJECT_REF não encontrado em public-config.ts");
} else if (generatedUrl !== `https://${expectedRef}.supabase.co`) {
  violations.push(
    `client.ts gerado aponta para "${generatedUrl ?? "(sem SUPABASE_URL)"}", divergente do projeto esperado (${expectedRef}) de public-config.ts`,
  );
}
if (!generatedKey) {
  violations.push("SUPABASE_PUBLISHABLE_KEY não encontrada no client.ts gerado");
} else if (generatedKey.startsWith("sb_secret_")) {
  violations.push("client.ts gerado contém uma chave SECRETA (sb_secret_) — nunca pode ir ao navegador");
} else if (generatedKey.startsWith("sb_publishable_")) {
  if (generatedKey.length <= "sb_publishable_".length) {
    violations.push("chave publishable do client.ts gerado está vazia após o prefixo");
  }
} else {
  // JWT legado: só é seguro no navegador se for anon do projeto esperado.
  const parts = generatedKey.split(".");
  let payload = null;
  try {
    if (parts.length === 3) {
      const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      payload = JSON.parse(Buffer.from(base64, "base64").toString("utf8"));
    }
  } catch {
    payload = null;
  }
  if (!payload || payload.role !== "anon" || (payload.ref !== undefined && payload.ref !== expectedRef)) {
    violations.push("chave do client.ts gerado não é publishable nem JWT anon do projeto esperado");
  }
}

// Guardião do catálogo (Ciclo 3): as imagens de produto da vitrine precisam
// declarar dimensões intrínsecas (width/height) pra o navegador reservar a
// caixa antes do download — sem isso, cada foto que chega empurra a lista
// (CLS) e a rolagem perde a posição. A virtualização por CSS
// (catalog-defer-item) também é obrigatória: é ela que mantém o custo de
// renderização proporcional à tela, sem windowing JS (que quebraria as
// âncoras de categoria e o scroll-spy).
const catalogSource = await readFile(join(root, "src/routes/loja/$slug/index.tsx"), "utf8");
if (!catalogSource.includes("catalog-defer-item")) {
  violations.push("catálogo da vitrine perdeu a virtualização por CSS (catalog-defer-item)");
}
for (const imgTag of catalogSource.match(/<img[^>]*product\.image_url[^>]*>/g) ?? []) {
  if (!/\bwidth=\{/.test(imgTag) || !/\bheight=\{/.test(imgTag)) {
    violations.push(`imagem de produto do catálogo sem width/height intrínsecos (CLS): ${imgTag.slice(0, 80)}…`);
  }
}

// Cache de borda das páginas públicas (Ciclo 3): landing e vitrine são
// conteúdo público anônimo e declaram a janela compartilhada de
// public-page-cache.ts (a mesma da API pública de produto) — sem ela, o
// runtime responde no-cache e TODA visita paga o SSR completo (TTFB de
// 1,5–4,3 s medido no ar). O header NUNCA pode vazar pras rotas
// transacionais da loja nem pra rota-mãe (que as irmãs herdariam).
const pageCacheSource = await readFile(join(root, "src/lib/public-page-cache.ts"), "utf8");
if (
  !pageCacheSource.includes(
    '"public, max-age=30, s-maxage=60, stale-while-revalidate=300"',
  )
) {
  violations.push(
    "public-page-cache.ts perdeu a janela de cache de borda aprovada (public, max-age=30, s-maxage=60, stale-while-revalidate=300)",
  );
}
for (const publicPage of ["src/routes/index.tsx", "src/routes/loja/$slug/index.tsx"]) {
  const source = await readFile(join(root, publicPage), "utf8");
  if (!source.includes("PUBLIC_PAGE_CACHE_CONTROL")) {
    violations.push(
      `${publicPage}: página pública sem o cache de borda (PUBLIC_PAGE_CACHE_CONTROL) — toda visita volta a pagar o SSR completo`,
    );
  }
}
for (const transactional of [
  "src/routes/loja/$slug/route.tsx",
  "src/routes/loja/$slug/carrinho.tsx",
  "src/routes/loja/$slug/checkout.tsx",
  "src/routes/loja/$slug/pedido-enviado.tsx",
  "src/routes/loja/$slug/acompanhar.tsx",
]) {
  const source = await readFile(join(root, transactional), "utf8");
  if (source.includes("PUBLIC_PAGE_CACHE_CONTROL")) {
    violations.push(
      `${transactional}: rota transacional NÃO pode usar o cache de borda público (PUBLIC_PAGE_CACHE_CONTROL)`,
    );
  }
}

if (violations.length > 0) {
  console.error("Storefront UX guard falhou:\n");
  for (const violation of violations) console.error(`- ${violation}`);
  process.exit(1);
}

console.log(`Storefront UX guard passed (${checks.length} superfícies críticas verificadas).`);
