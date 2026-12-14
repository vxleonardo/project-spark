import { Check, Sparkles } from "lucide-react";

import { PlanCatalog } from "@/components/billing/PlanCatalog";
import { Reveal } from "@/components/motion/Reveal";
import type { PublicPlan, PublicUsageBilling } from "@/lib/marketing.functions";

export function formatBrlCents(cents: number, currency: string): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: currency || "BRL",
  }).format(cents / 100);
}

export function PricingSection({
  plans,
  usageBilling,
}: {
  plans: PublicPlan[];
  usageBilling?: PublicUsageBilling | null;
}) {
  const maximumTrialDays = plans.reduce(
    (maximum, plan) =>
      Math.max(
        maximum,
        ...plan.prices.map((price) => Number(price.trial_days) || 0),
      ),
    0,
  );

  return (
    <section id="planos" className="px-4 py-24 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1240px]">
        <Reveal className="max-w-3xl">
          <h2 className="font-condensed text-5xl font-extrabold uppercase leading-[0.92] tracking-[-0.01em] text-foreground sm:text-6xl">
            Preço na mesa, sem letra miúda
          </h2>
          <p className="mt-5 max-w-2xl text-base leading-7 text-foreground/65">
            Escolha pelo tamanho da sua operação: preço, capacidade e o que muda de um plano para o
            outro, tudo nesta página — sem precisar falar com vendedor.
          </p>

          <div className="mt-7 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground bg-card px-3.5 py-2 text-xs font-extrabold text-foreground">
              <Check className="size-3.5 shrink-0" /> Comece com R$ 0
            </span>
            {usageBilling?.enabled ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground bg-card px-3.5 py-2 text-xs font-extrabold text-foreground">
                <Check className="size-3.5 shrink-0" /> Grátis até {usageBilling.freeOrdersPerMonth} pedidos
                concluídos/mês · depois{" "}
                {formatBrlCents(usageBilling.pricePerOrderCents, usageBilling.currency)} por pedido
                excedente
              </span>
            ) : null}
            {maximumTrialDays > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground bg-brand px-3.5 py-2 text-xs font-extrabold text-brand-foreground">
                <Sparkles className="size-3.5 shrink-0" /> Até {maximumTrialDays} dias grátis em plano elegível
              </span>
            ) : null}
          </div>
        </Reveal>

        <Reveal className="mt-10">
          <PlanCatalog plans={plans} context="marketing" />
        </Reveal>

        <p className="mt-6 max-w-3xl text-sm leading-6 text-foreground/65">
          Os valores, limites e recursos exibidos aqui são carregados do catálogo comercial atual
          da Comandiva.
        </p>
      </div>
    </section>
  );
}
