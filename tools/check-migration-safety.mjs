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

// ---------------------------------------------------------------------------
// Grants de tabela para anon/public (Lote 1 / achado C4 da auditoria geral)
//
// O gate antigo só casava o literal `GRANT ALL ... TO anon`. A migration
// 20260818154825 concedeu a lista explícita
// `SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER` para `anon`
// em 9 tabelas e passou invisível. As regras abaixo analisam cada statement
// GRANT por inteiro (privilégios, objeto e grantee), não uma janela de texto:
//
//   N1 — escrita/destrutivo (INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES,
//        TRIGGER, CREATE ou ALL) para anon/public: FALHA, sem allowlist.
//   N2 — SELECT (somente leitura) em tabela para anon/public: FALHA, salvo
//        allowlist explícita abaixo, chaveada por tabela + policy que a usa.
//   N3 — GRANT ... ON ALL TABLES ... TO anon/public: FALHA (raio = schema).
//
// Grants para authenticated/service_role/postgres NÃO são alvo destas regras
// (a redução de `authenticated` é desenho separado) e REVOKE não é GRANT:
// nenhum dos dois pode virar falso positivo aqui.
// ---------------------------------------------------------------------------

// Allowlist N2: única tabela com policy pública de leitura para anon hoje.
// - category_profiles: policy category_profiles_public_read
//   (FOR SELECT TO anon USING (is_active)), migration
//   20260818154825_restore_hardened_access_controls.sql — catálogo público
//   de perfis de categoria ativos.
const ANON_SELECT_ALLOWLIST = new Set(["category_profiles"]);

// Exceções históricas: arquivo + regra, nunca genéricas. A migration abaixo
// é histórico já aplicado e imutável (projeto conectado ao Lovable — não se
// edita migration publicada); os grants dela foram revogados pela migration
// 20261210103000_revoke_anon_broad_grants_lote1.sql. Sem este registro, o
// gate nasceria vermelho para sempre sobre um fato já corrigido.
const HISTORICAL_EXCEPTIONS = [
  {
    file: "20260818154825_restore_hardened_access_controls.sql",
    rule: "GRANT de escrita/destrutivo para anon/public (N1)",
    reason:
      "Grants revogados pela migration 20261210103000_revoke_anon_broad_grants_lote1.sql; histórico imutável.",
  },
];

const SENSITIVE_PRIVILEGES = new Set([
  "INSERT",
  "UPDATE",
  "DELETE",
  "TRUNCATE",
  "REFERENCES",
  "TRIGGER",
  "CREATE",
  "ALL",
]);

const KNOWN_ROLES = new Set(["anon", "public", "authenticated", "service_role", "postgres"]);

// Remove comentários SQL (-- e /* */) substituindo por espaços e PRESERVANDO
// as quebras de linha, para a linha reportada continuar sendo a do arquivo.
// Limitação conhecida e aceita: `--` ou `/*` dentro de literal de string
// ('...--...') seria tratado como comentário; esse padrão não ocorre nas
// migrations deste projeto.
function stripSqlComments(sql) {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/--[^\n]*/g, (m) => " ".repeat(m.length));
}

function lineAt(text, index) {
  return text.slice(0, index).split("\n").length;
}

// Analisa um statement GRANT completo (terminado em `;`). Retorna os achados
// das regras N1/N2/N3, ou [] se o statement não concede nada a anon/public
// ou está coberto pela allowlist N2.
function analyzeGrantStatement(statement) {
  const results = [];
  const head = statement.match(/^GRANT\s+(?<privs>[\s\S]+?)\s+ON\s+(?<obj>[\s\S]+?)\s+TO\s+(?<rest>[\s\S]+)$/i);
  if (!head?.groups) return results;

  // Grantees: procura papéis conhecidos no trecho após o TO. Isso cobre
  // `TO anon`, `TO anon, authenticated`, `TO ROLE public` e o texto de um
  // grant dinâmico dentro de format('GRANT ... TO anon', ...) em bloco DO.
  const granteeTokens = (head.groups.rest.toLowerCase().match(/[a-z_][a-z0-9_]*/g) ?? []).filter((t) =>
    KNOWN_ROLES.has(t),
  );
  if (!granteeTokens.some((t) => t === "anon" || t === "public")) return results;

  // Privilégios: normaliza caixa, remove listas de colunas `(col, ...)` e
  // expande ALL [PRIVILEGES] para o marcador ALL.
  const privText = head.groups.privs.toUpperCase().replace(/\([^)]*\)/g, " ");
  const privileges = new Set(
    privText
      .split(",")
      .map((p) => p.trim().replace(/\s+/g, " "))
      .filter(Boolean)
      .flatMap((p) => (p === "ALL" || p === "ALL PRIVILEGES" ? ["ALL"] : [p])),
  );

  const objText = head.groups.obj.trim().replace(/\s+/g, " ");
  const objUpper = objText.toUpperCase();

  // EXECUTE em FUNCTION/PROCEDURE é do check dedicado acima (com a allowlist
  // dele); N1/N2/N3 não duplicam esse achado.
  if (privileges.size === 1 && privileges.has("EXECUTE")) return results;

  const isAllTables = /^ALL\s+TABLES\b/i.test(objUpper);

  if (isAllTables) {
    results.push({
      rule: "GRANT em ALL TABLES para anon/public (N3)",
      advice:
        "GRANT sobre ALL TABLES entrega o schema inteiro para anon/public. Conceda por tabela, com policy correspondente.",
    });
  }

  const sensitive = [...privileges].filter((p) => SENSITIVE_PRIVILEGES.has(p));
  if (sensitive.length > 0) {
    results.push({
      rule: "GRANT de escrita/destrutivo para anon/public (N1)",
      advice: `O papel anon/public não deve receber ${sensitive.join(", ")}. Grants acompanham policies: sem policy anon, sem grant; TRUNCATE nem passa por RLS.`,
    });
    return results;
  }

  // Somente leitura: SELECT em tabela exige allowlist explícita (N2).
  if (privileges.size === 1 && privileges.has("SELECT") && /^TABLE\b/i.test(objUpper)) {
    const tables = objText
      .replace(/^TABLE\s+/i, "")
      .split(",")
      .map((t) =>
        t
          .trim()
          .replace(/^"?(?:public)"?\./i, "")
          .replace(/"/g, "")
          .split(/\s+/)[0]
          .toLowerCase(),
      )
      .filter(Boolean);
    const notAllowed = tables.filter((t) => !ANON_SELECT_ALLOWLIST.has(t));
    if (notAllowed.length > 0) {
      results.push({
        rule: "GRANT SELECT para anon/public sem allowlist (N2)",
        advice: `SELECT para anon/public em ${notAllowed.join(", ")} exige policy pública correspondente e registro na allowlist ANON_SELECT_ALLOWLIST do checker, com a justificativa.`,
      });
    }
  }

  return results;
}

for (const name of entries) {
  const path = join(MIGRATIONS_DIR, name);
  const sql = await readFile(path, "utf8");
  const stripped = stripSqlComments(sql);

  for (const check of checks) {
    check.pattern.lastIndex = 0;
    const matches = [...stripped.matchAll(check.pattern)];
    for (const match of matches) {
      const matchedText = match[0];
      if (check.allow?.test(matchedText)) continue;

      findings.push({ file: name, line: lineAt(stripped, match.index ?? 0), check: check.name, advice: check.advice });
    }
  }

  // Regras N1/N2/N3 por statement GRANT.
  for (const match of stripped.matchAll(/GRANT\s+[^;]+?;/gi)) {
    for (const result of analyzeGrantStatement(match[0].trim())) {
      const excepted = HISTORICAL_EXCEPTIONS.some((e) => e.file === name && e.rule === result.rule);
      if (excepted) continue;
      findings.push({
        file: name,
        line: lineAt(stripped, match.index ?? 0),
        check: result.rule,
        advice: result.advice,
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
