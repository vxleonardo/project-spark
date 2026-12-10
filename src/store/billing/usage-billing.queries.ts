import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { getMyStoreUsageBilling } from "@/lib/usage-billing.functions";

export function useMyStoreUsageBilling(storeId: string | null) {
  const fn = useServerFn(getMyStoreUsageBilling);

  return useQuery({
    queryKey: ["store-usage-billing", storeId],
    queryFn: () => fn({ data: { storeId: storeId! } }),
    enabled: Boolean(storeId),
    staleTime: 30_000,
    retry: 1,
  });
}
