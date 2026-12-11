import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { OPERATIONAL_STALE_MS } from "@/lib/query-stale-times";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = supabase.rpc.bind(supabase) as any;

export interface PlatformStoreIntegration {
  storeId: string;
  storeName: string;
  channel: string;
  status: "aguardando_autorizacao" | "ativo" | "erro" | "desvinculado";
  merchantId: string | null;
  merchantName: string | null;
  lastEventAt: string | null;
  lastPollAt: string | null;
  lastError: string | null;
  orders30d: number;
  pendingSync: number;
  failedSync: number;
}

/** Lote H — visão somente leitura das integrações de marketplace por loja. */
export function usePlatformStoreIntegrations() {
  return useQuery({
    queryKey: ["platform", "store-integrations"],
    queryFn: async () => {
      const { data, error } = await rpc("admin_list_store_integrations", {});
      if (error) throw new Error(error.message);
      return (data?.links ?? []) as PlatformStoreIntegration[];
    },
    staleTime: OPERATIONAL_STALE_MS,
  });
}
