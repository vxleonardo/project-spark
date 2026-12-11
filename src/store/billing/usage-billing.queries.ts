import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { getMyStoreUsageBilling } from "@/lib/usage-billing.functions";
import { FINANCIAL_STALE_MS } from "@/lib/query-stale-times";

export function useMyStoreUsageBilling(storeId: string | null) {
  const fn = useServerFn(getMyStoreUsageBilling);

  return useQuery({
    queryKey: ["store-usage-billing", storeId],
    queryFn: () => fn({ data: { storeId: storeId! } }),
    enabled: Boolean(storeId),
    staleTime: FINANCIAL_STALE_MS,
    retry: 1,
  });
}
