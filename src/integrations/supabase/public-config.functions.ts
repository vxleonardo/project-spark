import { createServerFn } from "@tanstack/react-start";

import {
  EXPECTED_SUPABASE_URL,
  isBrowserSafeSupabaseKey,
  parsePublishableKeys,
  type PublicSupabaseBrowserConfig,
} from "./public-config";

export type { PublicSupabaseBrowserConfig };

const AUTH_SETTINGS_URL = `${EXPECTED_SUPABASE_URL}/auth/v1/settings`;
const VALIDATION_TIMEOUT_MS = 3_000;

// Browser-safe Supabase publishable key for the COMANDIVA project (comandiva,
// ref tyoaawucsqmhvyibqmik). Publishable keys are intentionally public and are
// protected by RLS; privileged sb_secret_* material is never accepted or
// exposed by this bootstrap.
const EXTERNAL_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_9JBfnltWMYOI2y2u4qFb5w_uK-udSb4";

function configuredCandidates(): string[] {
  return [
    process.env.COMANDIVA_SUPABASE_PUBLISHABLE_KEY,
    process.env.SUPABASE_PUBLISHABLE_KEY,
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    ...parsePublishableKeys(process.env.SUPABASE_PUBLISHABLE_KEYS),
    process.env.SUPABASE_ANON_KEY,
  ]
    .filter(isBrowserSafeSupabaseKey)
    .map((value) => value.trim())
    .filter((value, index, values) => values.indexOf(value) === index);
}

async function belongsToExpectedProject(key: string): Promise<boolean> {
  if (process.env.CI === "true") return true;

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

let resolvedConfig: Promise<PublicSupabaseBrowserConfig> | null = null;

async function resolvePublicConfig(): Promise<PublicSupabaseBrowserConfig> {
  const candidates = configuredCandidates();
  for (const candidate of candidates) {
    if (await belongsToExpectedProject(candidate)) {
      return { url: EXPECTED_SUPABASE_URL, publishableKey: candidate };
    }
  }

  // Lovable production can omit public env vars or block server-side validation
  // calls. This key is intentionally browser-public, belongs to the fixed
  // COMANDIVA project (comandiva) and was validated independently before being
  // retained here.
  return {
    url: EXPECTED_SUPABASE_URL,
    publishableKey: EXTERNAL_SUPABASE_PUBLISHABLE_KEY,
  };
}

export const getPublicSupabaseBrowserConfig = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicSupabaseBrowserConfig> => {
    resolvedConfig ??= resolvePublicConfig();
    return resolvedConfig;
  },
);
