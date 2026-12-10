/**
 * Lote F4 — Ganhos do entregador.
 *
 * O valor é calculado no servidor conforme o MODELO DE PAGAMENTO que a
 * loja configurou para este entregador:
 *   por_entrega: entregas concluídas no período × valor por entrega;
 *   diaria:      dias com pelo menos 1 entrega concluída × diária;
 *   salario:     valor mensal (mês parcial = proporcional aos dias).
 * A tela só apresenta — nenhuma conta é feita no cliente.
 */
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Banknote, CalendarDays, PackageCheck, RefreshCcw, Wallet } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/feedback/ErrorState";
import { useMyCourierEarnings } from "@/store/couriers/hooks/useCouriers";
import type { CourierPaymentModel } from "@/store/couriers/courier.types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/app/entregador/ganhos")({
  head: () => ({ meta: [{ title: "Meus ganhos | Comandiva" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: CourierEarningsPage,
});

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

const MODEL_LABEL: Record<CourierPaymentModel, string> = {
  por_entrega: "Por entrega",
  diaria: "Diária",
  salario: "Salário mensal",
};

const MODEL_EXPLAIN: Record<CourierPaymentModel, string> = {
  por_entrega: "Você recebe por cada entrega concluída no período.",
  diaria: "Você recebe a diária por cada dia em que concluiu pelo menos uma entrega.",
  salario: "Salário mensal da loja. Em períodos parciais, o valor é proporcional aos dias do mês.",
};

function iso(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

type PeriodKey = "mes_atual" | "mes_passado" | "ultimos_30";

function periodRange(key: PeriodKey): { from: string; to: string; label: string } {
  const now = new Date();
  if (key === "mes_atual") {
    const from = new Date(now.getFullYear(), now.getMonth(), 1);
    const to = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { from: iso(from), to: iso(to), label: "Este mês" };
  }
  if (key === "mes_passado") {
    const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const to = new Date(now.getFullYear(), now.getMonth(), 0);
    return { from: iso(from), to: iso(to), label: "Mês passado" };
  }
  const to = now;
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
  return { from: iso(from), to: iso(to), label: "Últimos 30 dias" };
}

const PERIODS: PeriodKey[] = ["mes_atual", "mes_passado", "ultimos_30"];

function CourierEarningsPage() {
  const [periodKey, setPeriodKey] = useState<PeriodKey>("mes_atual");
  const range = periodRange(periodKey);
  const { data, isLoading, isError, refetch, isRefetching } = useMyCourierEarnings(range.from, range.to);

  return (
    <main className="mx-auto max-w-lg space-y-4 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-[.12em] text-muted-foreground">Meus ganhos</p>
          <p className="mt-1 text-sm text-muted-foreground">Calculados pela loja conforme o seu modelo de pagamento.</p>
        </div>
        <Button variant="ghost" size="icon" aria-label="Atualizar ganhos" onClick={() => void refetch()} disabled={isRefetching}>
          <RefreshCcw className={cn("size-4", isRefetching && "animate-spin")} />
        </Button>
      </div>

      <div className="flex gap-2" role="tablist" aria-label="Período">
        {PERIODS.map((key) => (
          <Button
            key={key}
            size="sm"
            variant={periodKey === key ? "default" : "outline"}
            className="flex-1 font-bold"
            onClick={() => setPeriodKey(key)}
          >
            {periodRange(key).label}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-4"><Skeleton className="h-36 w-full" /><Skeleton className="h-24 w-full" /><Skeleton className="h-48 w-full" /></div>
      ) : isError || !data ? (
        <ErrorState title="Não foi possível carregar seus ganhos" description="Verifique sua conexão e tente novamente." onRetry={() => refetch()} />
      ) : (
        <>
          <section className="rounded-[26px] border border-border bg-card p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{data.storeName}</p>
                <p className="mt-2 font-display text-4xl font-black text-brand">{money.format(data.totalCents / 100)}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {new Date(`${data.period.from}T12:00:00`).toLocaleDateString("pt-BR")} a {new Date(`${data.period.to}T12:00:00`).toLocaleDateString("pt-BR")}
                </p>
              </div>
              <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand"><Wallet className="size-6" /></div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-black text-brand">{MODEL_LABEL[data.model]}</span>
              <span className="text-sm font-bold">{money.format(data.amountCents / 100)}{data.model === "por_entrega" ? " por entrega" : data.model === "diaria" ? " por dia" : " por mês"}</span>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">{MODEL_EXPLAIN[data.model]}</p>
          </section>

          <section className="grid grid-cols-2 gap-3">
            <Card><CardContent className="p-4"><PackageCheck className="size-5 text-success" /><p className="mt-3 text-3xl font-black">{data.deliveriesCompleted}</p><p className="text-xs font-bold uppercase text-muted-foreground">Entregas concluídas</p></CardContent></Card>
            <Card><CardContent className="p-4"><CalendarDays className="size-5 text-brand" /><p className="mt-3 text-3xl font-black">{data.activeDays}</p><p className="text-xs font-bold uppercase text-muted-foreground">Dias com entrega</p></CardContent></Card>
          </section>

          {data.model === "salario" && data.months.length > 0 ? (
            <section className="rounded-[26px] border border-border bg-card p-4 shadow-sm">
              <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-muted-foreground"><Banknote className="size-4" /> Por mês</p>
              <div className="mt-3 divide-y">
                {data.months.map((month) => (
                  <div key={month.month} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div>
                      <p className="font-bold">{new Date(`${month.month}-15T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</p>
                      <p className="text-xs text-muted-foreground">{month.coveredDays} de {month.daysInMonth} dias do período</p>
                    </div>
                    <p className="font-black">{money.format(month.amountCents / 100)}</p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {data.model !== "salario" && data.days.length > 0 ? (
            <section className="rounded-[26px] border border-border bg-card p-4 shadow-sm">
              <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-muted-foreground"><CalendarDays className="size-4" /> Por dia</p>
              <div className="mt-3 divide-y">
                {data.days.map((day) => (
                  <div key={day.date} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <p className="font-bold">{new Date(`${day.date}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" })}</p>
                    <p className="text-muted-foreground">{day.deliveries} {day.deliveries === 1 ? "entrega" : "entregas"}</p>
                    <p className="font-black">{money.format((data.model === "diaria" ? data.amountCents : day.deliveries * data.amountCents) / 100)}</p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {data.deliveriesCompleted === 0 && data.model !== "salario" ? (
            <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Nenhuma entrega concluída neste período.</p>
          ) : null}
        </>
      )}
    </main>
  );
}
