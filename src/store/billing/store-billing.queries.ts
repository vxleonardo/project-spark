import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { getMyStoreBillingAccess } from "@/lib/store-billing.functions";
import { FINANCIAL_STALE_MS } from "@/lib/query-stale-times";

export function useStoreBillingAccess(storeId: string | null) {
  const fn = useServerFn(getMyStoreBillingAccess);

  return useQuery({
    queryKey: ["store-billing-access", storeId],
    queryFn: () => fn({ data: { storeId: storeId! } }),
    enabled: Boolean(storeId),
    staleTime: FINANCIAL_STALE_MS,
    refetchInterval: 60_000,
    retry: 1,
  });
}
