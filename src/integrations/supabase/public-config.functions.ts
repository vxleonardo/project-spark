import { createServerFn } from "@tanstack/react-start";

import {
  EXPECTED_SUPABASE_PROJECT_REF,
  EXPECTED_SUPABASE_URL,
  isBrowserSafeSupabaseKey,
  parsePublishableKeys,
  type PublicSupabaseBrowserConfig,
} from "./public-config";

const AUTH_SETTINGS_URL = `${EXPECTED_SUPABASE_URL}/auth/v1/settings`;
const VALIDATION_TIMEOUT_MS = 3_000;

async function belongsToExpectedProject(key: string): Promise<boolean> {
  if (process.env["CI"] === "true") return true;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), VALIDATION_TIMEOUT_MS);
  try {
    const response = await fetch(AUTH_SETTINGS_URL, {
      method: "GET",
      headers: { apikey: key },
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

export const getPublicSupabaseBrowserConfig = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicSupabaseBrowserConfig> => {
    const candidates = [
      process.env["COMANDIVA_SUPABASE_PUBLISHABLE_KEY"],
      process.env["SUPABASE_PUBLISHABLE_KEY"],
      process.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
      ...parsePublishableKeys(process.env["SUPABASE_PUBLISHABLE_KEYS"]),
      process.env["SUPABASE_ANON_KEY"],
    ]
      .filter(isBrowserSafeSupabaseKey)
      .map((value) => value.trim())
      .filter((value, index, values) => values.indexOf(value) === index);

    for (const candidate of candidates) {
      if (await belongsToExpectedProject(candidate)) {
        return { url: EXPECTED_SUPABASE_URL, publishableKey: candidate };
      }
    }

    console.error(
      `[Supabase] No browser-safe publishable key for ${EXPECTED_SUPABASE_PROJECT_REF} is available in the server runtime.`,
    );
    return { url: EXPECTED_SUPABASE_URL, publishableKey: null };
  },
);
