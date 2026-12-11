/**
 * Projeto esperado de TODA configuração pública do Supabase. O valor da chave
 * pública do navegador mora no cliente gerado (`client.ts`, regenerado pela
 * sincronização externa) — fonte única do valor, lida pelo middleware em
 * `src/start.ts` a partir da própria instância. Para a regeneração não
 * divergir em silêncio, o guardião em `tools/check-storefront-ux.mjs` exige
 * que a URL e a chave de `client.ts` concordem com este projeto e sejam
 * browser-safe (publishable ou JWT anon deste ref; nunca `sb_secret_`).
 */
export const EXPECTED_SUPABASE_PROJECT_REF = "tyoaawucsqmhvyibqmik";
export const EXPECTED_SUPABASE_URL = `https://${EXPECTED_SUPABASE_PROJECT_REF}.supabase.co`;

/**
 * Header em que o cliente informa a própria chave pública nas chamadas de
 * server function (ver o middleware em `src/start.ts`). O servidor trata o
 * valor como CANDIDATA não confiável: ela só é usada depois de validada
 * contra o projeto esperado em `server-public-key.server.ts`. O header
 * existe porque o runtime publicado não tem as variáveis SUPABASE_* deste
 * projeto (injeta as de outra fundação) — a chave pública do app, que já
 * viaja no bundle do cliente por desenho, é a fonte que o app realmente tem.
 */
export const PUBLIC_SUPABASE_KEY_HEADER = "x-comandiva-publishable-key";

export type PublicSupabaseBrowserConfig = {
  url: string;
  publishableKey: string | null;
};

function legacyJwtPayload(value: string): Record<string, unknown> | null {
  const parts = value.split(".");
  if (parts.length !== 3 || !parts.every(Boolean) || !value.startsWith("eyJ")) return null;

  try {
    const encoded = parts[1];
    if (!encoded) return null;
    const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const parsed: unknown = JSON.parse(atob(padded));
    return parsed !== null && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function isBrowserSafeSupabaseKey(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const normalized = value.trim();
  if (!normalized || normalized.startsWith("sb_secret_")) return false;
  if (normalized.startsWith("sb_publishable_")) {
    return normalized.length > "sb_publishable_".length;
  }

  const payload = legacyJwtPayload(normalized);
  if (payload?.role !== "anon") return false;
  return payload.ref === undefined || payload.ref === EXPECTED_SUPABASE_PROJECT_REF;
}

export function isExpectedSupabaseUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname === `${EXPECTED_SUPABASE_PROJECT_REF}.supabase.co` &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export function parsePublishableKeys(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return Object.values(parsed).filter((value): value is string => typeof value === "string");
  } catch {
    return [];
  }
}
