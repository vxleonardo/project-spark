/**
 * Lote F2/F3 — Configurações de entrega da loja.
 *
 * Prova de entrega (F2): a LOJA decide se a conclusão da entrega exige o
 * PIN que o cliente vê no acompanhamento do pedido. Desligado (padrão),
 * o entregador conclui sem código. Ligado, a conclusão pede o PIN ou um
 * escape com motivo registrado, visível no detalhe do pedido.
 *
 * Despacho (F3): manual (a loja atribui ou o entregador aceita a oferta)
 * ou automático (o sistema atribui sozinho para o entregador disponível
 * mais livre). Sem a prontidão de rotas (chave do provedor + loja
 * georreferenciada + recurso ativo no plano), o automático degrada para
 * a oferta manual e registra o motivo — a prontidão aparece abaixo.
 */
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, KeyRound, Truck } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ErrorState } from "@/components/feedback/ErrorState";
import {
  useSetStoreDeliveryProofMode,
  useSetStoreDispatchMode,
  useStoreDeliveryProofSettings,
  useStoreDispatchSettings,
} from "@/store/couriers/hooks/useCouriers";
import { useStoreScope } from "@/store-scope/StoreScopeProvider";

export const Route = createFileRoute("/app/loja/configuracoes/entregas")({
  component: EntregasSection,
});

function EntregasSection() {
  const { storeId } = useStoreScope();
  const proof = useStoreDeliveryProofSettings(storeId);
  const dispatch = useStoreDispatchSettings(storeId);
  const setProof = useSetStoreDeliveryProofMode();
  const setDispatch = useSetStoreDispatchMode();

  if (proof.isLoading || dispatch.isLoading) {
    return <div className="space-y-4"><Skeleton className="h-8 w-56" /><Skeleton className="h-44 w-full" /><Skeleton className="h-44 w-full" /></div>;
  }
  if (proof.isError || dispatch.isError || !proof.data || !dispatch.data) {
    return <ErrorState title="Não foi possível carregar as configurações de entrega" description="Tente novamente em instantes." onRetry={() => { void proof.refetch(); void dispatch.refetch(); }} />;
  }

  const proofSettings = proof.data;
  const dispatchSettings = dispatch.data;
  const canManage = proofSettings.canManage && dispatchSettings.canManage;
  const pinOn = proofSettings.deliveryProofMode === "pin";
  const autoOn = dispatchSettings.dispatchMode === "automatico";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-black">Entregas</h1>
        <p className="mt-1 text-sm text-muted-foreground">Como a entrega é despachada e como a conclusão é comprovada.</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-brand" /><CardTitle className="text-lg">Prova de entrega com código (PIN)</CardTitle></div>
          <CardDescription>
            Com a prova ligada, o entregador só conclui a entrega digitando o código de 6 dígitos que o cliente vê na tela de acompanhamento do pedido.
            Se o cliente não tiver o código, o entregador conclui registrando o motivo — e o detalhe do pedido mostra se fechou com código ou com motivo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <Label className="text-base">Exigir código na entrega</Label>
              <p className="text-sm text-muted-foreground">{pinOn ? "Ligado: entregas novas já saem com a exigência." : "Desligado: o entregador conclui sem código."}</p>
            </div>
            <Switch
              checked={pinOn}
              disabled={!canManage || setProof.isPending}
              onCheckedChange={(value) => setProof.mutate({ storeId, mode: value ? "pin" : "none" })}
              aria-label="Exigir código na entrega"
            />
          </div>
          {!canManage ? <p className="mt-3 text-xs text-muted-foreground">Somente proprietário ou gerente alteram esta configuração.</p> : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2"><Truck className="h-5 w-5 text-brand" /><CardTitle className="text-lg">Modo de despacho</CardTitle></div>
          <CardDescription>
            Manual: a loja atribui o entregador ou ele aceita a oferta. Automático: ao ficar pronta, a entrega vai sozinha para o entregador
            disponível com menos entregas em andamento — quem recusar uma entrega não a recebe de novo.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <Label className="text-base">Despacho automático</Label>
              <p className="text-sm text-muted-foreground">{autoOn ? "Ligado: novas entregas são atribuídas automaticamente." : "Desligado: despacho manual/oferta."}</p>
            </div>
            <Switch
              checked={autoOn}
              disabled={!canManage || setDispatch.isPending}
              onCheckedChange={(value) => setDispatch.mutate({ storeId, mode: value ? "automatico" : "manual" })}
              aria-label="Despacho automático"
            />
          </div>

          {dispatchSettings.smartReady ? (
            <div className="flex gap-3 rounded-xl border border-success/30 bg-success-soft p-3 text-sm">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
              <p><strong>Pronto para despachar.</strong> Rotas ativas ({dispatchSettings.provider ?? "provedor de rotas"}) e loja localizada no mapa.</p>
            </div>
          ) : (
            <div className="flex gap-3 rounded-xl border border-warning/30 bg-warning-soft p-3 text-sm">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
              <div>
                <p><strong>Despacho automático em espera.</strong> Enquanto a prontidão de rotas não estiver completa, as entregas seguem para a oferta manual e o motivo fica registrado na auditoria da entrega.</p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
                  <li>Chave do provedor de rotas configurada na plataforma{dispatchSettings.provider ? ` (${dispatchSettings.provider})` : ""};</li>
                  <li>Recurso de entregas inteligente ativo no plano da loja;</li>
                  <li>Loja localizada no mapa: {dispatchSettings.storeGeocoded ? "ok" : "pendente — confira o Endereço da loja"}.</li>
                </ul>
              </div>
            </div>
          )}
          {!canManage ? <p className="text-xs text-muted-foreground">Somente proprietário ou gerente alteram esta configuração.</p> : null}
        </CardContent>
      </Card>
    </div>
  );
}
