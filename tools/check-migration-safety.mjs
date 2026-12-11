import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");
const BASELINE = "20260810222500_app_error_observability_index.sql";

const entries = (await readdir(MIGRATIONS_DIR))
  .filter((name) => name.endsWith(".sql") && name > BASELINE)
  .sort();

const findings = [];

const checks = [
  {
    name: "RLS desativado",
    pattern: /ALTER\s+TABLE[\s\S]{0,220}?DISABLE\s+ROW\s+LEVEL\s+SECURITY/gi,
    advice: "Não desative RLS em tabelas expostas. Crie policies explícitas ou documente uma exceção revisada.",
  },
  {
    name: "GRANT ALL para anon",
    pattern: /GRANT\s+ALL(?:\s+PRIVILEGES)?[\s\S]{0,260}?\bTO\s+(?:ROLE\s+)?anon\b/gi,
    advice: "O papel anon não deve receber privilégios amplos.",
  },
  {
    name: "EXECUTE privilegiado para anon",
    // O escopo do match não atravessa `;` para não confundir grants distintos
    // (um GRANT dinâmico para authenticated seguido, mais abaixo, de um grant
    // anônimo deliberado é ruído, não achado).
    pattern: /GRANT\s+EXECUTE\s+ON\s+(?:FUNCTION|PROCEDURE)[^;]{0,320}?\bTO\s+(?:ROLE\s+)?anon\b/gi,
    advice: "RPCs anônimas exigem revisão explícita. Prefira função pública mínima e allowlist deliberada.",
    // Allowlist deliberada: superfícies públicas mínimas do cardápio, sem PII
    // e sem escrita, necessárias antes de qualquer identificação do cliente.
    allow: /^GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+public\.(?:check_public_store_slug\s*\(\s*text\s*\)|storefront_delivery_quote\s*\([^)]*\))\s+TO\s+anon\b/i,
  },
  {
    name: "service role/secret literal",
    pattern: /(?:sb_secret_[A-Za-z0-9_-]{12,}|SUPABASE_SERVICE_ROLE_KEY\s*=|service_role\s*[:=]\s*["'][A-Za-z0-9._-]{20,}["'])/gi,
    advice: "Nunca versione service-role keys ou secrets em migration.",
  },
];

for (const name of entries) {
  const path = join(MIGRATIONS_DIR, name);
  const sql = await readFile(path, "utf8");

  for (const check of checks) {
    check.pattern.lastIndex = 0;
    const matches = [...sql.matchAll(check.pattern)];
    for (const match of matches) {
      const matchedText = match[0];
      if (check.allow?.test(matchedText)) continue;

      const before = sql.slice(0, match.index ?? 0);
      const line = before.split("\n").length;
      findings.push({ file: name, line, check: check.name, advice: check.advice });
    }
  }
}

// Guardião de referências do baseline (Ciclo 3, lote 0299/0300):
// toda função private.*/public.* CHAMADA por algum lote precisa estar
// DEFINIDA em algum lote. plpgsql só resolve chamadas em runtime, então
// o replay integral NÃO acusa função fantasma — foi assim que
// require_platform_permission (0294), assert_shark_capabilities (0295),
// reserve_product_inventory, backend_quote_store_payout e
// compute_payout_target_release_at (0299/0300) quebraram fluxos vivos
// com 42883 mesmo com CI verde. Referências a TABELAS (insert into /
// from / join / references / on ...) não são chamadas e são ignoradas.
{
  const { readdir: rd, readFile: rf } = await import("node:fs/promises");
  const lotesDir = join(process.cwd(), "supabase", "baseline", "lotes");
  const loteFiles = (await rd(lotesDir)).filter((n) => n.endsWith(".sql")).sort();
  const defined = new Set();
  const tables = new Set();
  const called = new Map();
  // Só vale o estado FINAL: um lote novo pode substituir o corpo de uma
  // função e remover a chamada fantasma (foi o caso do lote 0299).
  // Analisamos o último corpo de cada função + todo o SQL fora de
  // definições (DO blocks e comandos de topo executam no replay).
  const lastBody = new Map();
  const remainders = [];
  const fnBlock =
    /create\s+(?:or\s+replace\s+)?function\s+(?:private|public)\.(\w+)\s*\([\s\S]*?\$(?:function|wrapper)?\$[\s\S]*?\$(?:function|wrapper)?\$\s*;/gi;
  for (const name of loteFiles) {
    const clean = (await rf(join(lotesDir, name), "utf8")).replace(/--[^\n]*/g, "");
    for (const m of clean.matchAll(/create\s+(?:or\s+replace\s+)?function\s+(?:private|public)\.(\w+)\s*\(/gi))
      defined.add(m[1].toLowerCase());
    for (const m of clean.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:private|public)\.(\w+)/gi))
      tables.add(m[1].toLowerCase());
    remainders.push([name, clean
      .replace(fnBlock, (block, fn) => {
        lastBody.set(fn.toLowerCase(), [name, block]);
        return " ";
      })
      // Literais de texto fora de corpos (ex.: COMMENT ON) podem citar
      // nomes de funções sem chamá-las.
      .replace(/'(?:[^']|'')*'/g, "''")]);
  }
  const scan = (file, text) => {
    for (const m of text.matchAll(/\b(?:private|public)\.(\w+)\s*\(/g)) {
      const fn = m[1].toLowerCase();
      if (tables.has(fn)) continue;
      const before = text.slice(Math.max(0, (m.index ?? 0) - 30), m.index ?? 0).toLowerCase();
      if (/(insert\s+into|update|from|join|references|alter\s+table|create\s+table|delete\s+from|on|truncate)\s*$/.test(before)) continue;
      if (/create\s+(?:or\s+replace\s+)?function\s+$/.test(before)) continue;
      if (/comment\s+on\s+\w+\s+[\w.]*$/.test(before)) continue;
      if (!called.has(fn)) called.set(fn, file);
    }
  };
  for (const [file, text] of remainders) scan(file, text);
  for (const [file, block] of lastBody.values()) scan(file, block);
  for (const [fn, file] of called) {
    if (!defined.has(fn)) {
      findings.push({
        file: `supabase/baseline/lotes/${file}`,
        line: 0,
        check: `Função chamada e nunca definida no baseline: ${fn}`,
        advice:
          "plpgsql resolve em runtime: a chamada passa no replay e quebra o fluxo vivo com 42883. Defina a função num lote novo do baseline (semântica a partir do uso/config existente) ou remova a chamada.",
      });
    }
  }
}

if (findings.length > 0) {
  console.error("Database migration safety checks failed:\n");
  for (const finding of findings) {
    console.error(`- ${finding.file}:${finding.line} — ${finding.check}`);
    console.error(`  ${finding.advice}`);
  }
  console.error(
    "\nSe uma exposição anônima for realmente necessária, faça uma revisão explícita e adapte a regra de forma específica; não desative o gate inteiro.",
  );
  process.exit(1);
}

console.log(
  entries.length === 0
    ? `Migration safety checks passed. No migrations newer than ${BASELINE}.`
    : `Migration safety checks passed for ${entries.length} migration(s) newer than ${BASELINE}.`,
);
