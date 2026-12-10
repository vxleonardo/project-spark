/**
 * Lote H — Configurações → Integrações: vínculo da loja com o iFood.
 *
 * A loja informa o ID do merchant (painel do iFood) e o vínculo nasce
 * "aguardando autorização": a ativação conclui quando a plataforma
 * confirma a autorização com as credenciais do app Comandiva no iFood.
 * Com o vínculo ativo, os pedidos do iFood entram na mesma fila da
 * loja (com o selo do canal) e cada transição interna volta para o
 * iFood automaticamente. Desvincular para de receber na hora e apaga
 * os tokens guardados da loja.
 */
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, Clock3, Link2, Unlink } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/feedback/ErrorState";
import type { IfoodLinkStatus } from "@/store/integrations/store-ifood.api";
import {
  useCancelStoreIfoodLink,
  useRequestStoreIfoodLink,
  useStoreIfoodIntegration,
} from "@/store/integrations/store-ifood.queries";
import { useStoreScope } from "@/store-scope/StoreScopeProvider";

export const Route = createFileRoute("/app/loja/configuracoes/integracoes")({
  component: IntegracoesSection,
});

const STATUS_LABEL: Record<IfoodLinkStatus, string> = {
  nao_vinculado: "Não vinculado",
  aguardando_autorizacao: "Aguardando autorização",
  ativo: "Ativo",
  erro: "Com erro",
  desvinculado: "Desvinculado",
};

function IntegracoesSection() {
  const { storeId } = useStoreScope();
  const integration = useStoreIfoodIntegration(storeId);
  const requestLink = useRequestStoreIfoodLink();
  const cancelLink = useCancelStoreIfoodLink();
  const [merchantId, setMerchantId] = useState("");

  if (integration.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }
  if (integration.isError || !integration.data) {
    return (
      <ErrorState
        title="Não foi possível carregar as integrações"
        description="Tente novamente em instantes."
        onRetry={() => void integration.refetch()}
      />
    );
  }

  const data = integration.data;
  const canManage = data.canManage;
  const linked = data.status === "aguardando_autorizacao" || data.status === "ativo" || data.status === "erro";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-black">Integrações</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Receba pedidos de outros canais direto na fila da sua loja.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Link2 className="h-5 w-5 text-brand" />
              <CardTitle className="text-lg">iFood</CardTitle>
            </div>
            <Badge variant={data.status === "ativo" ? "success" : data.status === "erro" ? "danger" : "secondary"}>
              {STATUS_LABEL[data.status]}
            </Badge>
          </div>
          <CardDescription>
            Com o vínculo ativo, os pedidos feitos no iFood aparecem na sua fila com o selo do canal,
            e aceitar, preparar, deixar pronto e cancelar aqui atualiza o iFood automaticamente.
            Pedidos com entrega do próprio iFood não despacham entregadores da loja.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {data.status === "ativo" ? (
            <div className="flex gap-3 rounded-xl border border-success/30 bg-success-soft p-3 text-sm">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
              <p>
                <strong>Recebendo pedidos do iFood.</strong>{" "}
                Merchant <span className="tabular-nums">{data.merchantId}</span>
                {data.lastEventAt ? (
                  <> · último evento em {new Date(data.lastEventAt).toLocaleString("pt-BR")}</>
                ) : null}
                .
              </p>
            </div>
          ) : null}

          {data.status === "aguardando_autorizacao" ? (
            <div className="flex gap-3 rounded-xl border border-warning/30 bg-warning-soft p-3 text-sm">
              <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
              <div>
                <p>
                  <strong>Vínculo aguardando autorização.</strong> Merchant{" "}
                  <span className="tabular-nums">{data.merchantId}</span> registrado. Falta concluir a
                  autorização da loja no ecossistema iFood — a plataforma confirma e o status vira
                  "Ativo" automaticamente.
                </p>
              </div>
            </div>
          ) : null}

          {data.status === "erro" ? (
            <div className="flex gap-3 rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
              <p>
                <strong>A integração encontrou um erro.</strong>{" "}
                {data.lastError ?? "A última comunicação com o iFood falhou."} Se persistir, fale com o
                suporte da plataforma.
              </p>
            </div>
          ) : null}

          {!linked ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="ifood-merchant">ID do merchant no iFood</Label>
                <Input
                  id="ifood-merchant"
                  value={merchantId}
                  onChange={(event) => setMerchantId(event.target.value)}
                  placeholder="Ex.: 00000000-0000-0000-0000-000000000000"
                  disabled={!canManage || requestLink.isPending}
                />
                <p className="text-xs text-muted-foreground">
                  Você encontra o ID no Portal do Parceiro iFood, nos dados da loja. Cada merchant só
                  pode estar vinculado a uma loja aqui.
                </p>
              </div>
              <Button
                onClick={() => storeId && requestLink.mutate({ storeId, merchantId: merchantId.trim() })}
                disabled={!canManage || requestLink.isPending || merchantId.trim().length < 8}
              >
                Vincular iFood
              </Button>
              {!canManage ? (
                <p className="text-xs text-muted-foreground">
                  Somente proprietário ou gerente alteram esta configuração.
                </p>
              ) : null}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground">
                Para trocar de merchant ou parar de receber pedidos do iFood, desvincule a loja. Os
                pedidos já recebidos continuam na fila até serem concluídos.
              </p>
              <Button
                variant="outline"
                onClick={() => storeId && cancelLink.mutate({ storeId })}
                disabled={!canManage || cancelLink.isPending}
                className="gap-2"
              >
                <Unlink className="size-4" /> Desvincular
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
