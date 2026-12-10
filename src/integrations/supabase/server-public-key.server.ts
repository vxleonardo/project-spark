import { isBrowserSafeSupabaseKey, parsePublishableKeys } from "./public-config";

export function requirePublicSupabaseKey(): string {
  const key = [
    process.env["COMANDIVA_SUPABASE_PUBLISHABLE_KEY"],
    process.env["SUPABASE_PUBLISHABLE_KEY"],
    process.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
    ...parsePublishableKeys(process.env["SUPABASE_PUBLISHABLE_KEYS"]),
    process.env["SUPABASE_ANON_KEY"],
  ].find(isBrowserSafeSupabaseKey);

  if (!key) {
    throw new Error("A browser-safe Supabase publishable/anon key is not configured");
  }
  return key.trim();
}
