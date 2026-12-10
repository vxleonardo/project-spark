import { afterEach, describe, expect, it } from "bun:test";

import {
  EXPECTED_SUPABASE_PROJECT_REF,
  EXPECTED_SUPABASE_URL,
  isBrowserSafeSupabaseKey,
  isExpectedSupabaseUrl,
  parsePublishableKeys,
} from "./public-config.ts";
import { getPublicSupabaseBrowserConfig } from "./public-config.functions.ts";

const ENV_NAMES = [
  "CI",
  "COMANDIVA_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_PUBLISHABLE_KEY",
  "VITE_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_PUBLISHABLE_KEYS",
  "SUPABASE_ANON_KEY",
];
const originalEnv = Object.fromEntries(ENV_NAMES.map((name) => [name, process.env[name]]));

function jwt(role, ref = EXPECTED_SUPABASE_PROJECT_REF) {
  const encode = (value) =>
    btoa(JSON.stringify(value)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ role, ref })}.signature`;
}

afterEach(() => {
  for (const name of ENV_NAMES) {
    const value = originalEnv[name];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("Supabase browser public configuration", () => {
  it("accepts publishable keys and rejects secret keys", () => {
    expect(isBrowserSafeSupabaseKey("sb_publishable_current")).toBe(true);
    expect(isBrowserSafeSupabaseKey("sb_secret_current")).toBe(false);
  });

  it("accepts only anon JWTs for the expected project", () => {
    expect(isBrowserSafeSupabaseKey(jwt("anon"))).toBe(true);
    expect(isBrowserSafeSupabaseKey(jwt("service_role"))).toBe(false);
    expect(isBrowserSafeSupabaseKey(jwt("anon", "another-project"))).toBe(false);
  });

  it("accepts only the expected HTTPS project URL", () => {
    expect(isExpectedSupabaseUrl(EXPECTED_SUPABASE_URL)).toBe(true);
    expect(isExpectedSupabaseUrl("https://another-project.supabase.co")).toBe(false);
    expect(isExpectedSupabaseUrl(`http://${EXPECTED_SUPABASE_PROJECT_REF}.supabase.co`)).toBe(false);
  });

  it("parses only string values from the publishable-key dictionary", () => {
    expect(parsePublishableKeys('{"default":"sb_publishable_one","other":42}')).toEqual([
      "sb_publishable_one",
    ]);
    expect(parsePublishableKeys("not-json")).toEqual([]);
  });

  it("returns the current server-runtime publishable key to the browser", async () => {
    process.env.CI = "true";
    process.env.COMANDIVA_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_current";
    await expect(getPublicSupabaseBrowserConfig()).resolves.toEqual({
      url: EXPECTED_SUPABASE_URL,
      publishableKey: "sb_publishable_current",
    });
  });

  it("never serializes secret or service-role candidates", async () => {
    process.env.CI = "true";
    process.env.COMANDIVA_SUPABASE_PUBLISHABLE_KEY = "sb_secret_current";
    process.env.SUPABASE_PUBLISHABLE_KEY = jwt("service_role");
    await expect(getPublicSupabaseBrowserConfig()).resolves.toEqual({
      url: EXPECTED_SUPABASE_URL,
      publishableKey: null,
    });
  });
});
