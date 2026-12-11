import { createServerFn } from "@tanstack/react-start";
import type { JsonObject } from "@/lib/json";

/**
 * Planos comerciais reais, lidos exclusivamente da fundação externa.
 * Nenhum valor é inventado na landing: se não houver plano ativo cadastrado,
 * a lista fica vazia.
 */
export type PublicPlanPrice = {
  billing_interval: "monthly" | "annual";
  amount_cents: number;
  currency: string;
  trial_days: number;
};

export type PublicPlan = {
  code: string;
  name: string;
  description: string | null;
  monthly_price: number;
  max_orders_month: number | null;
  max_team_members: number | null;
  max_couriers: number | null;
  features: JsonObject;
  prices: PublicPlanPrice[];
};

type PublicPlanRow = {
  code: string;
  name: string;
  description: string | null;
  monthly_price: number | string;
  max_orders_month: number | null;
  max_team_members: number | null;
  max_couriers: number | null;
  features?: JsonObject | null;
  prices?: Array<{
    billing_interval: "monthly" | "annual";
    amount_cents: number | string;
    currency: string;
    trial_days: number | string;
  }>;
};

const listPublicPlansServer = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicPlan[]> => {
    try {
      const { invokePediuPublicSupport } = await import(
        "@/integrations/supabase/public-support.server"
      );
      const rows = await invokePediuPublicSupport<PublicPlanRow[]>({ action: "plans" });
      return rows.map((plan) => ({
        code: plan.code,
        name: plan.name,
        description: plan.description,
        monthly_price: Number(plan.monthly_price),
        max_orders_month: plan.max_orders_month,
        max_team_members: plan.max_team_members,
        max_couriers: plan.max_couriers,
        features: plan.features ?? {},
        prices: (plan.prices ?? []).map((price) => ({
          billing_interval: price.billing_interval,
          amount_cents: Number(price.amount_cents),
          currency: price.currency,
          trial_days: Number(price.trial_days),
        })),
      }));
    } catch (error) {
      console.error("[marketing] planos indisponíveis", error);
      return [];
    }
  },
);

export async function listPublicPlans(): Promise<PublicPlan[]> {
  try {
    return await listPublicPlansServer();
  } catch (error) {
    console.error("[marketing] ponte de planos indisponível", error);
    return [];
  }
}

/**
 * Config pública mínima do billing por uso (franquia + preço por pedido
 * excedente), lida da mesma config que o admin edita
 * (private.usage_billing_config, lote 0287) via RPC pública dedicada
 * (lote 0291). A landing deriva os claims desses números — nenhum valor
 * comercial é escrito à mão no componente. Se a RPC não responder
 * (lote não aplicado, backend fora), retorna null e a landing usa
 * textos genéricos verdadeiros, sem números.
 */
export type PublicUsageBilling = {
  enabled: boolean;
  freeOrdersPerMonth: number;
  pricePerOrderCents: number;
  currency: string;
};

const getPublicUsageBillingServer = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicUsageBilling | null> => {
    try {
      // Leitura direta ao PostgREST com a chave publicável (a RPC é
      // pública e mínima por desenho — lote 0291).
      const { requirePublicSupabaseKey } = await import(
        "@/integrations/supabase/server-public-key.server"
      );
      const { getRequest } = await import("@tanstack/react-start/server");
      const publicKey = await requirePublicSupabaseKey(getRequest());
      const headers = new Headers({ "content-type": "application/json" });
      headers.set("apikey", publicKey);
      headers.set("authorization", `Bearer ${publicKey}`);
      const response = await fetch(
        "https://tyoaawucsqmhvyibqmik.supabase.co/rest/v1/rpc/get_public_usage_billing_config",
        { method: "POST", headers, body: "{}" },
      );
      if (!response.ok) return null;
      const data = (await response.json()) as Partial<PublicUsageBilling> | null;
      if (
        !data ||
        typeof data.enabled !== "boolean" ||
        typeof data.freeOrdersPerMonth !== "number" ||
        typeof data.pricePerOrderCents !== "number"
      ) {
        return null;
      }
      return {
        enabled: data.enabled,
        freeOrdersPerMonth: data.freeOrdersPerMonth,
        pricePerOrderCents: data.pricePerOrderCents,
        currency: typeof data.currency === "string" ? data.currency : "BRL",
      };
    } catch (error) {
      console.error("[marketing] config de billing por uso indisponível", error);
      return null;
    }
  },
);

export async function getPublicUsageBilling(): Promise<PublicUsageBilling | null> {
  try {
    return await getPublicUsageBillingServer();
  } catch (error) {
    console.error("[marketing] ponte de billing por uso indisponível", error);
    return null;
  }
}

export type LandingData = {
  plans: PublicPlan[];
  usageBilling: PublicUsageBilling | null;
};

/** Loader da landing: cada fonte degrada sozinha, nunca lança. */
export async function getLandingData(): Promise<LandingData> {
  const [plans, usageBilling] = await Promise.all([listPublicPlans(), getPublicUsageBilling()]);
  return { plans, usageBilling };
}
