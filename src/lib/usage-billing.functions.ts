import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Billing por uso (Lote J): franquia mensal de pedidos concluidos por loja
// e taxa por pedido excedente. Toda a regra vive no banco (RPCs
// get_my_store_usage_billing / admin_*_usage_billing_*); aqui so ha
// transporte autenticado e tipagem.

export interface UsageBillingCharge {
  id: string;
  status: string;
  amountCents: number;
  execution: string;
  createdAt: string;
}

export interface UsageBillingSummary {
  storeId: string;
  month: string;
  completedOrders: number;
  completedGross: number;
  reversals: number;
  freeAllowance: number;
  billableOrders: number;
  pricePerOrderCents: number;
  estimatedAmountCents: number;
  currency: string;
  modelEnabled: boolean;
  cycleStatus: "aberto" | "fechado";
  charge: UsageBillingCharge | null;
}

export interface UsageBillingConfig {
  enabled: boolean;
  freeOrdersPerMonth: number;
  pricePerOrderCents: number;
  currency: string;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface AdminUsageBillingItem extends UsageBillingSummary {
  storeName: string;
  storeSlug: string;
  storeStatus: string;
}

export interface AdminUsageBillingList {
  month: string;
  config: UsageBillingConfig;
  items: AdminUsageBillingItem[];
  totals: {
    completedOrders: number;
    billableOrders: number;
    estimatedAmountCents: number;
    closedCycles: number;
    stores: number;
  };
}

export interface CloseUsageBillingCycleResult {
  month: string;
  storesClosed: number;
  chargesCreated: number;
  totalAmountCents: number;
  items: Array<{
    created: boolean;
    chargeId: string;
    storeId: string;
    status: string;
    amountCents: number;
    completedOrders: number;
    billableOrders: number;
    execution: string;
  }>;
}

type RpcResult = { data: unknown; error: unknown };
type RpcCaller = (fn: string, args?: Record<string, unknown>) => Promise<RpcResult>;

const monthSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable()
  .optional();

const storeUsageInput = z.object({ storeId: z.string().uuid(), month: monthSchema });
const monthInput = z.object({ month: monthSchema });
const configInput = z.object({
  enabled: z.boolean(),
  freeOrdersPerMonth: z.number().int().min(0).max(100000),
  pricePerOrderCents: z.number().int().min(0).max(1000000),
});
const closeInput = z.object({
  month: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  storeId: z.string().uuid().nullable().optional(),
});

export const getMyStoreUsageBilling = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => storeUsageInput.parse(data))
  .handler(async ({ data, context }) => {
    const rpc = context.supabase.rpc.bind(context.supabase) as unknown as RpcCaller;
    const result = await rpc("get_my_store_usage_billing", { _store_id: data.storeId, _month: data.month ?? null });
    if (result.error) throw result.error;
    return result.data as UsageBillingSummary;
  });

export const getAdminUsageBillingConfig = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const rpc = context.supabase.rpc.bind(context.supabase) as unknown as RpcCaller;
    const result = await rpc("admin_get_usage_billing_config");
    if (result.error) throw result.error;
    return result.data as UsageBillingConfig;
  });

export const updateAdminUsageBillingConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => configInput.parse(data))
  .handler(async ({ data, context }) => {
    const rpc = context.supabase.rpc.bind(context.supabase) as unknown as RpcCaller;
    const result = await rpc("admin_update_usage_billing_config", {
      _enabled: data.enabled,
      _free_orders_per_month: data.freeOrdersPerMonth,
      _price_per_order_cents: data.pricePerOrderCents,
    });
    if (result.error) throw result.error;
    return result.data as UsageBillingConfig;
  });

export const listAdminUsageBilling = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => monthInput.parse(data))
  .handler(async ({ data, context }) => {
    const rpc = context.supabase.rpc.bind(context.supabase) as unknown as RpcCaller;
    const result = await rpc("admin_list_usage_billing", { _month: data.month ?? null });
    if (result.error) throw result.error;
    return result.data as AdminUsageBillingList;
  });

export const closeAdminUsageBillingCycle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => closeInput.parse(data))
  .handler(async ({ data, context }) => {
    const rpc = context.supabase.rpc.bind(context.supabase) as unknown as RpcCaller;
    const result = await rpc("admin_close_usage_billing_cycle", { _month: data.month, _store_id: data.storeId ?? null });
    if (result.error) throw result.error;
    return result.data as CloseUsageBillingCycleResult;
  });
