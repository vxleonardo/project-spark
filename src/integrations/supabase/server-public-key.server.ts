import {
  EXPECTED_SUPABASE_URL,
  PUBLIC_SUPABASE_KEY_HEADER,
  isBrowserSafeSupabaseKey,
  parsePublishableKeys,
} from "./public-config";

/**
 * Seleção da chave pública (publishable/anon) do Supabase usada pelos
 * consumidores de servidor — SEMPRE validada contra o projeto esperado.
 *
 * Causa do P0 do Ciclo 2 (10/12/2026): o runtime publicado injeta variáveis
 * SUPABASE_* de OUTRO projeto (fundação gerenciada da hospedagem). A seleção
 * antiga pegava a primeira chave "browser-safe" do ambiente sem conferir o
 * projeto; pareada à URL pinada do comandiva, a Auth rejeitava TODAS as
 * chamadas autenticadas das server functions ("Unauthorized: Invalid token")
 * e 5+ telas do admin (e as demais superfícies via server fn) ficavam em
 * erro permanente de carregamento.
 *
 * Regra agora:
 * 1. Candidatas: o header que o próprio app envia nas chamadas de server
 *    function (a chave pública da configuração pública do cliente, ver
 *    `PUBLIC_SUPABASE_KEY_HEADER` e o middleware em `src/start.ts`) e as
 *    variáveis de ambiente históricas, nesta ordem.
 * 2. Só entram chaves "browser-safe" (`isBrowserSafeSupabaseKey` — nada de
 *    `sb_secret_*` nem JWT que não seja anon).
 * 3. Cada candidata é validada contra o projeto esperado (GET em
 *    `/auth/v1/settings` com a chave): resposta OK = é deste projeto;
 *    resposta HTTP de erro = rejeitada de forma definitiva; falha de rede =
 *    inconclusiva (só então, e só se nenhuma candidata validar, vale o
 *    comportamento antigo de usar a primeira browser-safe — disponibilidade
 *    quando a verificação é impossível, nunca quando ela condena a chave).
 * 4. Só o resultado POSITIVO fica em cache no processo (a chave validada
 *    não muda entre requisições). Rejeição NUNCA é cacheada: as candidatas
 *    incluem um header por requisição, e um "nada validou" de uma chamada
 *    sem header não pode condenar a chamada seguinte, que traz a chave do
 *    app no header.
 */

const AUTH_SETTINGS_URL = `${EXPECTED_SUPABASE_URL}/auth/v1/settings`;
const VALIDATION_TIMEOUT_MS = 3_000;
const VALIDATED_CACHE_MS = 10 * 60_000;

type SelectionCache = { key: string; expiresAt: number };
let selectionCache: SelectionCache | undefined;

function envCandidates(): string[] {
  return [
    process.env["COMANDIVA_SUPABASE_PUBLISHABLE_KEY"],
    process.env["SUPABASE_PUBLISHABLE_KEY"],
    process.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
    ...parsePublishableKeys(process.env["SUPABASE_PUBLISHABLE_KEYS"]),
    process.env["SUPABASE_ANON_KEY"],
  ].filter(isBrowserSafeSupabaseKey);
}

function collectCandidates(request?: Request): string[] {
  const fromHeader = request?.headers.get(PUBLIC_SUPABASE_KEY_HEADER);
  const raw = [fromHeader, ...envCandidates()];
  return raw
    .filter(isBrowserSafeSupabaseKey)
    .map((value) => value.trim())
    .filter((value, index, values) => values.indexOf(value) === index);
}

type Validation = "belongs" | "rejected" | "unknown";

async function validateCandidate(key: string): Promise<Validation> {
  // Em CI o smoke usa chave dummy contra um Supabase inalcançável por
  // desenho; a validação de projeto não se aplica lá.
  if (process.env["CI"] === "true") return "belongs";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), VALIDATION_TIMEOUT_MS);
  try {
    const response = await fetch(AUTH_SETTINGS_URL, {
      method: "GET",
      headers: { apikey: key },
      signal: controller.signal,
    });
    return response.ok ? "belongs" : "rejected";
  } catch {
    return "unknown";
  } finally {
    clearTimeout(timeout);
  }
}

export async function resolvePublicSupabaseKey(request?: Request): Promise<string | null> {
  const now = Date.now();
  if (selectionCache && selectionCache.expiresAt > now) return selectionCache.key;

  const candidates = collectCandidates(request);
  let firstUnverifiable: string | undefined;

  for (const candidate of candidates) {
    const validation = await validateCandidate(candidate);
    if (validation === "belongs") {
      selectionCache = { key: candidate, expiresAt: now + VALIDATED_CACHE_MS };
      return candidate;
    }
    if (validation === "unknown" && firstUnverifiable === undefined) {
      firstUnverifiable = candidate;
    }
  }

  if (firstUnverifiable !== undefined) {
    // Nenhuma candidata pôde ser verificada (rede): mantém a primeira
    // browser-safe, como antes — mas NÃO cacheia como validada.
    return firstUnverifiable;
  }

  return null;
}

export async function requirePublicSupabaseKey(request?: Request): Promise<string> {
  const key = await resolvePublicSupabaseKey(request);
  if (!key) {
    throw new Error("A browser-safe Supabase publishable/anon key is not configured");
  }
  return key;
}
