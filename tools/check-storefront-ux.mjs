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
async function scanForWildcardCors(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await scanForWildcardCors(full);
    else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      const source = await readFile(full, "utf8");
      if (source.includes('"Access-Control-Allow-Origin": "*"')) {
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

if (violations.length > 0) {
  console.error("Storefront UX guard falhou:\n");
  for (const violation of violations) console.error(`- ${violation}`);
  process.exit(1);
}

console.log(`Storefront UX guard passed (${checks.length} superfícies críticas verificadas).`);
