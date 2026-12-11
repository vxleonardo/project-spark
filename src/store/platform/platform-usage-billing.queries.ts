import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import {
  closeAdminUsageBillingCycle,
  getAdminUsageBillingConfig,
  listAdminUsageBilling,
  updateAdminUsageBillingConfig,
} from "@/lib/usage-billing.functions";
import { FINANCIAL_STALE_MS } from "@/lib/query-stale-times";

export function useAdminUsageBillingConfig() {
  const fn = useServerFn(getAdminUsageBillingConfig);
  return useQuery({
    queryKey: ["platform", "usage-billing", "config"],
    queryFn: () => fn({ data: undefined }),
    staleTime: FINANCIAL_STALE_MS,
    retry: 0,
  });
}

export function useAdminUsageBillingList(month: string) {
  const fn = useServerFn(listAdminUsageBilling);
  return useQuery({
    queryKey: ["platform", "usage-billing", "list", month],
    queryFn: () => fn({ data: { month: `${month}-01` } }),
    staleTime: 15_000,
    retry: 0,
  });
}

export function useAdminUsageBillingActions() {
  const queryClient = useQueryClient();
  const updateConfigFn = useServerFn(updateAdminUsageBillingConfig);
  const closeCycleFn = useServerFn(closeAdminUsageBillingCycle);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["platform", "usage-billing"] });
  };

  const updateConfig = useMutation({
    mutationFn: (data: { enabled: boolean; freeOrdersPerMonth: number; pricePerOrderCents: number }) => updateConfigFn({ data }),
    onSuccess: invalidate,
  });
  const closeCycle = useMutation({
    mutationFn: (data: { month: string; storeId?: string | null }) => closeCycleFn({ data }),
    onSuccess: invalidate,
  });
  return { updateConfig, closeCycle };
}
