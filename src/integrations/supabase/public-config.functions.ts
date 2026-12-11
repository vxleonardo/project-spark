import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

import {
  EXPECTED_SUPABASE_PROJECT_REF,
  EXPECTED_SUPABASE_URL,
  type PublicSupabaseBrowserConfig,
} from "./public-config";
import { resolvePublicSupabaseKey } from "./server-public-key.server";

export const getPublicSupabaseBrowserConfig = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicSupabaseBrowserConfig> => {
    // Seleção única e validada contra o projeto (env + header do próprio
    // app) em server-public-key.server.ts — antes esta função validava o
    // projeto mas os demais consumidores de servidor, não (P0 do Ciclo 2).
    const publishableKey = await resolvePublicSupabaseKey(getRequest());

    if (!publishableKey) {
      console.error(
        `[Supabase] No browser-safe publishable key for ${EXPECTED_SUPABASE_PROJECT_REF} is available in the server runtime.`,
      );
    }
    return { url: EXPECTED_SUPABASE_URL, publishableKey };
  },
);
