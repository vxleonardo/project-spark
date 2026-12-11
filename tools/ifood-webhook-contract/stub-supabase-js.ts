// Hermetic stub for npm:@supabase/supabase-js used ONLY by the iFood webhook
// contract test (see import_map.json in this folder). It never touches the
// network or a real database: `rpc` just records the call on globalThis and
// returns canned, success-shaped data so the webhook handler can run its
// full event-processing path offline.
type RpcCall = { name: string; args: Record<string, unknown> };

const g = globalThis as unknown as {
  __ifoodRpcCalls?: RpcCall[];
  __ifoodRateLimited?: boolean;
};
if (!Array.isArray(g.__ifoodRpcCalls)) g.__ifoodRpcCalls = [];

export function createClient(_url: string, _key: string, _options?: unknown) {
  return {
    rpc: async (name: string, args: Record<string, unknown>) => {
      g.__ifoodRpcCalls!.push({ name, args });
      // Webhook guard (Ciclo 2/S1b): the rate-limit RPC allows the request
      // only when it returns data === true. The harness flips
      // __ifoodRateLimited to exercise the 429 path.
      if (name === "consume_edge_rate_limit") return { data: !g.__ifoodRateLimited, error: null };
      if (name === "ifood_active_links") return { data: [], error: null };
      if (name === "ifood_apply_event") return { data: { status: "applied" }, error: null };
      if (name === "ifood_ingest_order") return { data: { replayed: false }, error: null };
      return { data: null, error: null };
    },
  };
}
