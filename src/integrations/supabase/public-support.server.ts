import { requirePublicSupabaseKey } from "./server-public-key.server";

const EXTERNAL_SUPABASE_URL = "https://tyoaawucsqmhvyibqmik.supabase.co";
const SUPPORT_EDGE_URL = `${EXTERNAL_SUPABASE_URL}/functions/v1/pediu-public-support`;

type SupportEnvelope<T> = { ok: true; data: T } | { ok: false; error?: string };

async function publishableKey(): Promise<string> {
  // Seleção compartilhada e validada contra o projeto (a leitura direta de
  // env que existia aqui sofria do mesmo P0 do Ciclo 2: o runtime publicado
  // injeta SUPABASE_* de outro projeto).
  let request: Request | undefined;
  try {
    const { getRequest } = await import("@tanstack/react-start/server");
    request = getRequest();
  } catch {
    request = undefined;
  }
  return requirePublicSupabaseKey(request);
}

export class PediuPublicSupportError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
  ) {
    super(code);
    this.name = "PediuPublicSupportError";
  }
}

export async function invokePediuPublicSupport<T>(payload: Record<string, unknown>): Promise<T> {
  const response = await fetch(SUPPORT_EDGE_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      apikey: await publishableKey(),
    },
    body: JSON.stringify(payload),
  });

  let parsed: SupportEnvelope<T> | null = null;
  try {
    parsed = (await response.json()) as SupportEnvelope<T>;
  } catch {
    throw new PediuPublicSupportError("support_invalid_response", response.status || 502);
  }

  if (!response.ok || !parsed || parsed.ok !== true) {
    const code = parsed && parsed.ok === false ? (parsed.error ?? "support_unavailable") : "support_unavailable";
    throw new PediuPublicSupportError(code, response.status || 502);
  }

  return parsed.data;
}
