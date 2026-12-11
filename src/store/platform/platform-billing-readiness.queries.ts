import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { getPlatformBillingProviderReadiness } from "@/lib/platform-billing-readiness.functions";
import { FINANCIAL_STALE_MS } from "@/lib/query-stale-times";

export function usePlatformBillingProviderReadiness() {
  const fn = useServerFn(getPlatformBillingProviderReadiness);
  return useQuery({
    queryKey: ["platform", "billing-provider-readiness", "stripe"],
    queryFn: () => fn({ data: undefined }),
    staleTime: FINANCIAL_STALE_MS,
    retry: 0,
    refetchOnWindowFocus: false,
  });
}
