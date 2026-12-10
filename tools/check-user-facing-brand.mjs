import { readdir, readFile } from "node:fs/promises";
import { extname, join, relative } from "node:path";

/**
 * Guardião de marca (Lote E).
 *
 * Regra: a marca antiga "Pediu Aqui" não pode aparecer em nenhuma superfície
 * que possa chegar ao usuário final. A marca pública vigente é Comandiva
 * (docs/BRAND_TRANSITION_COMANDIVA_2026-08-18.md).
 *
 * Superfícies varridas (o guardião original cobria só parte de src/ e deixava
 * passar o cupom térmico em src/lib — achado A9 da auditoria):
 * - src/** inteiro (rotas, componentes, lib, estilos, catálogo, storefront);
 * - public/** (ativos estáticos servidos: svg, manifest, robots, html);
 * - supabase/functions/** (respostas de API e e-mails transacionais).
 *
 * Fora de escopo, por serem registro histórico ou ferramenta interna — nunca
 * superfície pública: docs/** e README.md (inclui o próprio documento da
 * transição de marca), supabase/migrations/** e supabase/tests/** (histórico
 * imutável do banco e contratos internos), tools/** (ferramentas internas,
 * incluindo os geradores legados de ativos e os próprios guardiões).
 *
 * Exceções legítimas dentro do escopo ficam na allowlist nomeada abaixo,
 * cada uma com o motivo. Se um arquivo novo precisar de exceção, nomeie-o
 * aqui com justificativa — não enfraqueça a regra.
 */

const root = process.cwd();

const scanAreas = [
  { dir: join(root, "src"), extensions: [".ts", ".tsx", ".css"] },
  { dir: join(root, "public"), extensions: [".svg", ".json", ".webmanifest", ".html", ".txt", ".xml"] },
  { dir: join(root, "supabase", "functions"), extensions: [".ts", ".tsx", ".html", ".txt", ".json"] },
];

const LEGACY_ASSET_REASON =
  "ativo vetorial legado da identidade anterior (wordmark em contornos/títulos do SVG), " +
  "sem nenhuma referência em src/, no manifest ou nos scripts de instalação de marca; " +
  "mantido apenas como registro histórico da identidade antiga";

const allowlist = new Map([
  // Identificador técnico interno: domínio sintético de e-mail do entregador.
  // Nunca é exibido, enviado ou usado em recuperação (ver o próprio arquivo);
  // é identificador interno, não superfície pública.
  [
    "src/auth/courierIdentifier.ts",
    "domínio sintético interno courier.pediuaqui.internal — nunca exibido ao usuário",
  ],
  [
    "supabase/functions/pediu-backend-api/index.ts",
    "mesmo domínio sintético interno courier.pediuaqui.internal — constante interna da Edge Function",
  ],
  // Ativos legados da marca antiga em public/brand (não referenciados).
  ["public/brand/logo-global-v3.svg", LEGACY_ASSET_REASON],
  ["public/brand/logo-horizontal-carbon.svg", LEGACY_ASSET_REASON],
  ["public/brand/logo-horizontal-monochrome.svg", LEGACY_ASSET_REASON],
  ["public/brand/logo-horizontal-v2-white.svg", LEGACY_ASSET_REASON],
  ["public/brand/logo-horizontal-v2.svg", LEGACY_ASSET_REASON],
  ["public/brand/logo-horizontal-white.svg", LEGACY_ASSET_REASON],
  ["public/brand/logo-stacked-carbon.svg", LEGACY_ASSET_REASON],
  ["public/brand/logo-stacked-monochrome.svg", LEGACY_ASSET_REASON],
  ["public/brand/logo-stacked-v2-white.svg", LEGACY_ASSET_REASON],
  ["public/brand/logo-stacked-v2.svg", LEGACY_ASSET_REASON],
  ["public/brand/logo-stacked-white.svg", LEGACY_ASSET_REASON],
  ["public/brand/logo-ui-v4.svg", LEGACY_ASSET_REASON],
  ["public/brand/pediu-aqui-master.svg", LEGACY_ASSET_REASON],
  ["public/brand/pediu-aqui-symbol.svg", LEGACY_ASSET_REASON],
  ["public/brand/pediu-aqui-wordmark.svg", LEGACY_ASSET_REASON],
  ["public/brand/symbol-carbon-teal.svg", LEGACY_ASSET_REASON],
  ["public/brand/symbol-carbon.svg", LEGACY_ASSET_REASON],
  ["public/brand/symbol-global-v3.svg", LEGACY_ASSET_REASON],
  ["public/brand/symbol-teal.svg", LEGACY_ASSET_REASON],
  ["public/brand/symbol-v2.svg", LEGACY_ASSET_REASON],
  ["public/brand/symbol-white.svg", LEGACY_ASSET_REASON],
  ["public/brand/wordmark-v2.svg", LEGACY_ASSET_REASON],
]);

async function walk(dir, extensions) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(path, extensions)));
    else if (extensions.includes(extname(entry.name))) files.push(path);
  }
  return files;
}

const files = (
  await Promise.all(scanAreas.map((area) => walk(area.dir, area.extensions)))
).flat();

const OLD_BRAND = /Pediu\s*Aqui|PediuAqui/i;
const violations = [];
const tolerated = [];
for (const path of files) {
  const source = await readFile(path, "utf8");
  if (!OLD_BRAND.test(source)) continue;
  const rel = relative(root, path).split("\\").join("/");
  if (allowlist.has(rel)) tolerated.push(rel);
  else {
    violations.push(
      `${rel}: marca antiga "Pediu Aqui" em superfície que pode chegar ao usuário ` +
        `(se for exceção legítima, nomeie o arquivo na allowlist de tools/check-user-facing-brand.mjs com o motivo)`,
    );
  }
}

if (violations.length > 0) {
  console.error("User-facing brand guard falhou:\n");
  for (const violation of violations) console.error(`- ${violation}`);
  process.exit(1);
}

console.log(
  `User-facing brand guard passed (${files.length} arquivos verificados, ` +
    `${tolerated.length} exceções nomeadas na allowlist).`,
);
