import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCw, ScrollText, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { usePlatformAuditLogs } from "@/store/platform/platform-admin.queries";
import type { PlatformAuditLogItem } from "@/lib/platform-admin.functions";

export const Route = createFileRoute("/admin/auditoria")({ component: AdminAuditPage });

const PAGE_SIZE = 50;

const ACTION_LABELS: Record<string, string> = {
  "payment.refund_intent_created": "Intenção de estorno criada",
  "platform.professional_service_updated": "Serviço profissional atualizado",
  "platform.professional_service_order_status_changed": "Status de pedido de serviço alterado",
  "platform.store_suspended": "Loja suspensa",
  "platform.store_subscription_suspended": "Assinatura suspensa junto com a loja",
  "platform.store_reactivated": "Loja reativada",
  "platform.store_subscription_restored": "Assinatura restaurada com a loja",
  "store.team_member_invited": "Membro convidado para a equipe",
  "store.team_member_role_changed": "Papel de membro da equipe alterado",
  "store.team_member_access_changed": "Acesso de membro da equipe alterado",
  "delivery.occurrence_resolved": "Ocorrência de entrega resolvida",
  "courier.created": "Entregador criado",
  "courier_access_reset": "Acesso de entregador redefinido",
  "app.error": "Erro da aplicação",
};

const ACTION_OPTIONS = Object.entries(ACTION_LABELS).map(([value, label]) => ({ value, label }));

const ACTOR_KIND_LABELS: Record<string, string> = {
  sistema: "Sistema",
  loja: "Loja",
  entregador: "Entregador",
  admin: "Plataforma",
};

const PERIODS = [
  { value: "", label: "Todo o período" },
  { value: "24h", label: "Últimas 24h" },
  { value: "7d", label: "Últimos 7 dias" },
  { value: "30d", label: "Últimos 30 dias" },
] as const;

function periodToSince(period: string): string | undefined {
  const now = Date.now();
  if (period === "24h") return new Date(now - 24 * 3600_000).toISOString();
  if (period === "7d") return new Date(now - 7 * 24 * 3600_000).toISOString();
  if (period === "30d") return new Date(now - 30 * 24 * 3600_000).toISOString();
  return undefined;
}

function contextEntries(context: Record<string, unknown> | null): Array<[string, string]> {
  if (!context) return [];
  return Object.entries(context)
    .filter(([, value]) => value !== null && value !== undefined)
    .map(([key, value]) => [
      key,
      typeof value === "object" ? JSON.stringify(value) : String(value),
    ] as [string, string]);
}

function AdminAuditPage() {
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("");
  const [actorKind, setActorKind] = useState("");
  const [period, setPeriod] = useState("");
  const [page, setPage] = useState(0);

  const filters = useMemo(
    () => ({
      action: action || undefined,
      actorKind: actorKind || undefined,
      search: search.trim() || undefined,
      since: periodToSince(period),
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    }),
    [action, actorKind, search, period, page],
  );
  const logs = usePlatformAuditLogs(filters);
  const items = logs.data?.items ?? [];
  const total = logs.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const resetPage = () => setPage(0);

  return (
    <main className="mx-auto w-full max-w-[1400px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[.16em] text-brand">Auditoria</p>
          <h1 className="mt-1 font-display text-3xl font-black">Trilha de auditoria</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Ações sensíveis registradas no servidor: estornos, serviços profissionais, suspensão e
            reativação de lojas, equipe e erros da aplicação.
          </p>
        </div>
        <Button variant="outline" onClick={() => void logs.refetch()}>
          <RefreshCw className="size-4" /> Atualizar
        </Button>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ScrollText className="size-5 text-brand" /> Eventos
          </CardTitle>
          <CardDescription>
            {logs.isLoading ? "Carregando…" : `${total} registro(s) no filtro atual.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-[1fr_auto_auto_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => { setSearch(event.target.value); resetPage(); }}
                placeholder="Buscar por ação ou recurso (ex.: refund, stores)"
                aria-label="Buscar na auditoria"
                className="pl-9"
              />
            </div>
            <select
              aria-label="Ação"
              value={action}
              onChange={(event) => { setAction(event.target.value); resetPage(); }}
              className="h-10 cursor-pointer rounded-md border border-input bg-background px-3 text-sm font-semibold outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
            >
              <option value="">Todas as ações</option>
              {ACTION_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <select
              aria-label="Tipo de ator"
              value={actorKind}
              onChange={(event) => { setActorKind(event.target.value); resetPage(); }}
              className="h-10 cursor-pointer rounded-md border border-input bg-background px-3 text-sm font-semibold outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
            >
              <option value="">Todos os atores</option>
              {Object.entries(ACTOR_KIND_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <select
              aria-label="Período"
              value={period}
              onChange={(event) => { setPeriod(event.target.value); resetPage(); }}
              className="h-10 cursor-pointer rounded-md border border-input bg-background px-3 text-sm font-semibold outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
            >
              {PERIODS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>

          {logs.isError ? (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center text-sm">
              Não foi possível carregar a auditoria.{" "}
              <button type="button" className="font-bold underline underline-offset-2" onClick={() => void logs.refetch()}>
                Tentar novamente
              </button>
            </div>
          ) : logs.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="h-20 animate-pulse rounded-xl border border-border bg-surface-muted" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              Nenhum evento neste filtro.
            </div>
          ) : (
            <div className="space-y-2">
              {items.map((item) => (
                <AuditRow key={item.id} item={item} />
              ))}
            </div>
          )}

          {total > PAGE_SIZE ? (
            <div className="flex items-center justify-between pt-1">
              <p className="text-xs text-muted-foreground">
                Página {page + 1} de {totalPages}
              </p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>
                  <ChevronLeft className="size-4" /> Anterior
                </Button>
                <Button size="sm" variant="outline" disabled={page + 1 >= totalPages} onClick={() => setPage((value) => value + 1)}>
                  Próxima <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </main>
  );
}

function AuditRow({ item }: { item: PlatformAuditLogItem }) {
  const entries = contextEntries(item.context);
  return (
    <div className="rounded-xl border p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{ACTION_LABELS[item.action] ?? item.action}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {item.storeName ? `${item.storeName} · ` : ""}
            {item.entity}
            {item.entityId ? ` · ${item.entityId.slice(0, 8)}…` : ""} · ação{" "}
            <code className="font-mono">{item.action}</code>
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Badge variant="secondary">{ACTOR_KIND_LABELS[item.actorKind] ?? item.actorKind}</Badge>
          <Badge variant="outline">{new Date(item.createdAt).toLocaleString("pt-BR")}</Badge>
        </div>
      </div>
      {entries.length > 0 ? (
        <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
          {entries.map(([key, value]) => (
            <div key={key} className="flex min-w-0 gap-1.5">
              <dt className="font-semibold">{key}:</dt>
              <dd className="min-w-0 break-words">{value.length > 220 ? `${value.slice(0, 220)}…` : value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}
