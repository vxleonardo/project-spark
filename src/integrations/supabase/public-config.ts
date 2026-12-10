export const EXPECTED_SUPABASE_PROJECT_REF = "ypgteuxzgqmkkkpvibhi";
export const EXPECTED_SUPABASE_URL = `https://${EXPECTED_SUPABASE_PROJECT_REF}.supabase.co`;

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
    return parsed !== null && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null;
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
