import { Gauge, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useAdminUsageBillingActions,
  useAdminUsageBillingConfig,
  useAdminUsageBillingList,
} from "@/store/platform/platform-usage-billing.queries";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

function currentMonthValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

// Billing por uso (Lote J) no admin: configuracao do modelo (franquia e
// taxa por pedido excedente) + apuracao mensal por loja + fechamento do
// ciclo. O fechamento gera a intencao de cobranca; a execucao na Stripe
// depende dos segredos (nada e cobrado a partir desta tela).
export function UsageBillingAdminSection() {
  const configQuery = useAdminUsageBillingConfig();
  const actions = useAdminUsageBillingActions();
  const [month, setMonth] = useState(currentMonthValue);
  const listQuery = useAdminUsageBillingList(month);

  const cfg = configQuery.data;
  const [enabled, setEnabled] = useState(true);
  const [freeOrders, setFreeOrders] = useState("50");
  const [price, setPrice] = useState("1,29");

  useEffect(() => {
    if (!cfg) return;
    queueMicrotask(() => {
      setEnabled(cfg.enabled);
      setFreeOrders(String(cfg.freeOrdersPerMonth));
      setPrice((cfg.pricePerOrderCents / 100).toFixed(2).replace(".", ","));
    });
  }, [cfg]);

  const isPastMonth = month < currentMonthValue();
  const items = listQuery.data?.items ?? [];
  const totals = listQuery.data?.totals;

  async function saveConfig() {
    const free = Number(freeOrders);
    const cents = Math.round(Number(price.replace(",", ".")) * 100);
    if (!Number.isInteger(free) || free < 0) return toast.error("Franquia inválida");
    if (!Number.isFinite(cents) || cents < 0) return toast.error("Preço inválido");
    try {
      await actions.updateConfig.mutateAsync({ enabled, freeOrdersPerMonth: free, pricePerOrderCents: cents });
      toast.success("Configuração do billing por uso salva");
    } catch {
      toast.error("Falha ao salvar a configuração");
    }
  }

  async function closeCycle(storeId?: string) {
    try {
      const result = await actions.closeCycle.mutateAsync({ month: `${month}-01`, storeId: storeId ?? null });
      toast.success(result.chargesCreated > 0 ? `Ciclo fechado: ${result.chargesCreated} cobrança(s) gerada(s)` : "Ciclo já estava fechado");
    } catch {
      toast.error("Falha ao fechar o ciclo");
    }
  }

  return (
    <section className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-brand-soft"><Gauge className="size-5 text-brand" /></span>
            <div>
              <CardTitle>Billing por uso</CardTitle>
              <CardDescription className="mt-1">Cada loja tem uma franquia mensal de pedidos concluídos. Acima dela, cada pedido concluído gera uma taxa, apurada no fechamento do ciclo. Os valores valem para todas as lojas e podem mudar a qualquer momento — o fechamento congela os valores do mês.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {configQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Carregando configuração…</p>
          ) : configQuery.isError || !cfg ? (
            <p className="text-sm text-destructive">Não foi possível carregar a configuração.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-[auto_1fr_1fr_auto] md:items-end">
              <label className="flex h-10 items-center gap-2 rounded-xl border px-3 text-sm">
                <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Modelo ativo
              </label>
              <div>
                <Label>Franquia gratuita (pedidos/mês por loja)</Label>
                <Input className="mt-1" inputMode="numeric" value={freeOrders} onChange={(e) => setFreeOrders(e.target.value)} />
              </div>
              <div>
                <Label>Taxa por pedido excedente (R$)</Label>
                <Input className="mt-1" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
              </div>
              <Button onClick={() => void saveConfig()} disabled={actions.updateConfig.isPending}>
                {actions.updateConfig.isPending ? <Loader2 className="size-4 animate-spin" /> : null} Salvar configuração
              </Button>
            </div>
          )}
          {cfg?.updatedAt ? <p className="mt-3 text-xs text-muted-foreground">Última alteração em {new Date(cfg.updatedAt).toLocaleString("pt-BR")}.</p> : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <CardTitle>Apuração por loja</CardTitle>
              <CardDescription className="mt-2">Pedidos concluídos contam na competência do mês (fuso da loja); cancelamento posterior desconta. Fechar o ciclo congela os números e gera a intenção de cobrança — a execução na Stripe depende dos segredos configurados.</CardDescription>
            </div>
            <div className="flex items-end gap-2">
              <div>
                <Label>Mês</Label>
                <Input className="mt-1" type="month" value={month} onChange={(e) => setMonth(e.target.value || currentMonthValue())} />
              </div>
              <Button variant="outline" disabled={!isPastMonth || actions.closeCycle.isPending} onClick={() => void closeCycle()}>
                {actions.closeCycle.isPending ? <Loader2 className="size-4 animate-spin" /> : null} Fechar ciclo de todas
              </Button>
            </div>
          </div>
          {!isPastMonth ? <p className="mt-2 text-xs text-muted-foreground">O ciclo só pode ser fechado depois que o mês termina.</p> : null}
        </CardHeader>
        <CardContent className="space-y-2">
          {listQuery.isLoading ? (
            <p className="py-4 text-sm text-muted-foreground">Carregando apuração…</p>
          ) : listQuery.isError ? (
            <p className="py-4 text-sm text-destructive">Não foi possível carregar a apuração deste mês.</p>
          ) : items.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma loja encontrada.</p>
          ) : (
            <>
              {items.map((item) => (
                <div key={item.storeId} className="flex flex-col gap-2 rounded-xl border border-border p-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{item.storeName}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.completedOrders} concluídos{item.reversals > 0 ? ` (${item.completedGross} − ${item.reversals} estorno${item.reversals === 1 ? "" : "s"})` : ""} · franquia {item.freeAllowance} · {item.billableOrders} excedente{item.billableOrders === 1 ? "" : "s"} · {brl.format(item.estimatedAmountCents / 100)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.cycleStatus === "fechado" ? (
                      <Badge variant={item.charge?.status === "pendente" ? "warning" : "outline"}>{item.charge?.status === "pendente" ? "Cobrança pendente (aguarda Stripe)" : "Fechado sem cobrança"}</Badge>
                    ) : (
                      <>
                        <Badge variant="brand">Ciclo aberto</Badge>
                        <Button size="sm" variant="outline" disabled={!isPastMonth || actions.closeCycle.isPending} onClick={() => void closeCycle(item.storeId)}>Fechar ciclo</Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
              {totals ? (
                <p className="pt-2 text-sm text-muted-foreground">
                  Total do mês: {totals.completedOrders} pedidos concluídos · {totals.billableOrders} excedentes · {brl.format(totals.estimatedAmountCents / 100)} apurados · {totals.closedCycles} de {totals.stores} ciclos fechados.
                </p>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
