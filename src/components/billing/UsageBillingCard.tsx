import { Gauge, RefreshCw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useMyStoreUsageBilling } from "@/store/billing/usage-billing.queries";

function formatMoney(cents: number | null | undefined, currency = "BRL") {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: currency || "BRL" }).format((cents ?? 0) / 100);
}

function formatMonth(month: string) {
  const date = new Date(`${month}T12:00:00`);
  if (!Number.isFinite(date.getTime())) return month;
  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(date);
}

// "Uso do mes" (Lote J): a loja acompanha a franquia de pedidos concluidos
// do billing por uso — quantos usou, quantos excedeu e o valor estimado.
export function UsageBillingCard({ storeId }: { storeId: string | null }) {
  const query = useMyStoreUsageBilling(storeId);

  if (!storeId) return null;

  const data = query.data;
  const percent = data ? Math.min(100, Math.round((data.completedOrders / Math.max(data.freeAllowance, 1)) * 100)) : 0;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-brand-soft"><Gauge className="size-5 text-brand" /></span>
            <div>
              <CardTitle>Uso do mês{data ? ` — ${formatMonth(data.month)}` : ""}</CardTitle>
              <CardDescription className="mt-1">Pedidos concluídos na franquia do seu plano por uso. Acima da franquia, cada pedido concluído tem uma taxa.</CardDescription>
            </div>
          </div>
          {data ? <Badge variant={data.cycleStatus === "fechado" ? "outline" : "brand"}>{data.cycleStatus === "fechado" ? "Ciclo fechado" : "Ciclo aberto"}</Badge> : null}
        </div>
      </CardHeader>
      <CardContent>
        {query.isLoading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><RefreshCw className="size-4 animate-spin" /> Carregando o uso do mês…</p>
        ) : query.isError || !data ? (
          <p className="text-sm text-muted-foreground">Não foi possível carregar o uso do mês agora.</p>
        ) : (
          <div className="space-y-4">
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-display text-3xl font-black">{data.completedOrders}<span className="text-base font-bold text-muted-foreground"> de {data.freeAllowance} pedidos gratuitos</span></p>
                <p className="text-sm font-semibold">{percent}% da franquia</p>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface-muted" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Uso da franquia de pedidos">
                <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${percent}%` }} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-border bg-surface-muted/35 p-3">
                <p className="text-[11px] font-bold uppercase tracking-[.1em] text-muted-foreground">Excedentes</p>
                <p className="mt-1 text-sm font-semibold">{data.billableOrders} pedido{data.billableOrders === 1 ? "" : "s"}</p>
              </div>
              <div className="rounded-xl border border-border bg-surface-muted/35 p-3">
                <p className="text-[11px] font-bold uppercase tracking-[.1em] text-muted-foreground">Taxa por excedente</p>
                <p className="mt-1 text-sm font-semibold">{formatMoney(data.pricePerOrderCents, data.currency)}</p>
              </div>
              <div className="rounded-xl border border-border bg-surface-muted/35 p-3">
                <p className="text-[11px] font-bold uppercase tracking-[.1em] text-muted-foreground">{data.cycleStatus === "fechado" ? "Valor do ciclo" : "Valor estimado"}</p>
                <p className="mt-1 text-sm font-semibold">{formatMoney(data.estimatedAmountCents, data.currency)}</p>
              </div>
            </div>
            {data.reversals > 0 ? <p className="text-xs text-muted-foreground">{data.reversals} pedido{data.reversals === 1 ? "" : "s"} concluído{data.reversals === 1 ? "" : "s"} e depois cancelado{data.reversals === 1 ? "" : "s"} foi{data.reversals === 1 ? "" : "ram"} descontado{data.reversals === 1 ? "" : "s"} da contagem.</p> : null}
            {!data.modelEnabled ? <p className="rounded-xl border border-brand/20 bg-brand-soft p-3 text-sm">A cobrança por uso está desligada no momento: os pedidos continuam contados, sem gerar taxa.</p> : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
