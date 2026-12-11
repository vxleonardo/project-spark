import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useMemo } from "react";

import {
  fetchCourierCounts,
  fetchCourierDetail,
  fetchCourierList,
  fetchEligibleCouriers,
  fetchDeliveryAssignment,
  updateCourier,
  activateCourier,
  deactivateCourier,
  assignCourier,
  reassignCourier,
  retryReturnedDelivery,
  cancelReturnedDelivery,
  fetchMyCourierOperationalContext,
  fetchDeliveryOccurrences,
  resolveDeliveryOccurrence,
  setMyCourierOnline,
  setMyCourierOffline,
  heartbeatMyCourierPresence,
  acceptMyDeliveryAssignment,
  declineMyDeliveryAssignment,
  confirmMyArrivalAtStore,
  confirmMyOrderPickup,
  startMyDelivery,
  completeMyDelivery,
  startMyDeliveryReturn,
  completeMyDeliveryReturn,
  reportMyDeliveryOccurrence,
  fetchMyDeliveryDetail,
  fetchStoreDeliveryProofSettings,
  setStoreDeliveryProofMode,
  fetchStoreDispatchSettings,
  setStoreDispatchMode,
  completeMyDeliveryWithPin,
  completeMyDeliveryWithProofEscape,
  setStoreCourierPaymentTerms,
  fetchMyCourierEarnings,
  fetchStoreCourierEarnings,
} from "../courier.api";
import { resetCourierAccess } from "@/lib/courier-access.functions";
import { createStoreCourier } from "@/lib/courier-provisioning.functions";
import { useServerFn } from "@tanstack/react-start";
import { extractCode, toFriendlyMessage } from "@/store-config/errors";
import type { DeliveryActionResult, CourierPresenceResult } from "../courier.types";
import { FINANCIAL_STALE_MS } from "@/lib/query-stale-times";

export function useCourierList(storeId: string | null, filters: any = {}) {
  const filterKey = useMemo(() => JSON.stringify(filters), [filters]);
  return useQuery({ queryKey: ["couriers", "list", storeId, filterKey], queryFn: () => fetchCourierList(storeId, filters), enabled: !!storeId });
}
export function useCourierCounts(storeId: string | null) { return useQuery({ queryKey: ["couriers", "counts", storeId], queryFn: () => fetchCourierCounts(storeId), enabled: !!storeId }); }
export function useCourierDetail(storeId: string | null, courierId: string | undefined) {
  return useQuery({ queryKey: ["couriers", "detail", storeId, courierId], queryFn: () => { if (!courierId) throw new Error("Entregador não informado."); return fetchCourierDetail(storeId, courierId); }, enabled: !!storeId && !!courierId });
}
export function useCreateCourier() {
  const queryClient = useQueryClient(); const createFn = useServerFn(createStoreCourier);
  return useMutation({ mutationFn: createFn, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["couriers"] }); toast.success("Entregador cadastrado com sucesso!"); }, onError: (error) => toast.error(toFriendlyMessage(error)) });
}
export function useUpdateCourier() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: updateCourier, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["couriers"] }); toast.success("Perfil atualizado!"); }, onError: (error) => { const code = extractCode(error); if (code === "VERSION_CONFLICT") { toast.error("O perfil foi alterado em outro aparelho. Recarregando..."); queryClient.invalidateQueries({ queryKey: ["couriers"] }); } else toast.error(toFriendlyMessage(error)); } });
}
export function useActivateCourier() { const queryClient = useQueryClient(); return useMutation({ mutationFn: activateCourier, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["couriers"] }); toast.success("Entregador ativado."); } }); }
export function useDeactivateCourier() { const queryClient = useQueryClient(); return useMutation({ mutationFn: deactivateCourier, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["couriers"] }); toast.success("Entregador inativado."); } }); }
export function useResetCourierAccess() { const resetFn = useServerFn(resetCourierAccess); return useMutation({ mutationFn: (variables: { data: { courier_id: string } }) => resetFn(variables), onSuccess: () => toast.success("Acesso redefinido com sucesso."), onError: (error) => toast.error(toFriendlyMessage(error)) }); }
export function useEligibleCouriers(storeId: string | null, orderId: string) { return useQuery({ queryKey: ["couriers", "eligible", storeId, orderId], queryFn: () => fetchEligibleCouriers(storeId, orderId), enabled: !!storeId && !!orderId }); }
export function useDeliveryAssignment(storeId: string | null, orderId: string) { return useQuery({ queryKey: ["couriers", "assignment", storeId, orderId], queryFn: () => fetchDeliveryAssignment(storeId, orderId), enabled: Boolean(storeId && orderId) }); }
export function useAssignCourier() { const queryClient = useQueryClient(); return useMutation({ mutationFn: assignCourier, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["store-orders"] }); queryClient.invalidateQueries({ queryKey: ["couriers"] }); toast.success("Entregador atribuído."); } }); }
export function useReassignCourier() { const queryClient = useQueryClient(); return useMutation({ mutationFn: reassignCourier, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["store-orders"] }); queryClient.invalidateQueries({ queryKey: ["couriers"] }); toast.success("Entregador trocado."); } }); }

function usePostReturnMutation<T>(mutationFn: (input: T) => Promise<unknown>, successMsg: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["store-orders"] });
      queryClient.invalidateQueries({ queryKey: ["couriers"] });
      queryClient.invalidateQueries({ queryKey: ["courier", "operational-context"] });
      toast.success(successMsg);
    },
    onError: (error) => {
      const code = extractCode(error);
      if (code === "VERSION_CONFLICT") toast.error("Este pedido foi atualizado em outro acesso. Recarregue os dados.");
      else toast.error(toFriendlyMessage(error));
    },
  });
}
export function useRetryReturnedDelivery() { return usePostReturnMutation(retryReturnedDelivery, "Nova tentativa liberada. Escolha um entregador."); }
export function useCancelReturnedDelivery() { return usePostReturnMutation(cancelReturnedDelivery, "Pedido cancelado após a devolução."); }

// Canal de atualizacao do entregador = polling de 15 s (mesma cadencia do
// CourierAlerts). Realtime via postgres_changes nao e viavel sem furar o
// desenho de seguranca: deliveries/delivery_occurrences tem RLS sem nenhuma
// policy para entregador (acesso so via RPCs DEFINER) e a unica tabela na
// publication supabase_realtime e o outbox da loja (store_order_realtime_events),
// ao qual o entregador nao tem acesso. Lote B (EN-2).
export function useMyCourierOperationalContext() { return useQuery({ queryKey: ["courier", "operational-context"], queryFn: () => fetchMyCourierOperationalContext(), staleTime: 30000, refetchOnWindowFocus: true, refetchInterval: 15000 }); }
export function useDeliveryOccurrences(storeId: string | null, orderId: string | null) { return useQuery({ queryKey: ["couriers", "occurrences", storeId, orderId], queryFn: () => fetchDeliveryOccurrences(storeId, orderId as string), enabled: !!storeId && !!orderId }); }
export function useResolveDeliveryOccurrence() { const queryClient = useQueryClient(); return useMutation({ mutationFn: resolveDeliveryOccurrence, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["couriers", "occurrences"] }); queryClient.invalidateQueries({ queryKey: ["couriers"] }); toast.success("Ocorrência resolvida."); }, onError: (error) => toast.error(toFriendlyMessage(error)) }); }
export function useSetCourierOnline() { const queryClient = useQueryClient(); return useMutation({ mutationFn: setMyCourierOnline, onSuccess: (data: CourierPresenceResult) => { queryClient.setQueryData(["courier", "operational-context"], (old: any) => old ? { ...old, onlineIntent: data.onlineIntent, presenceStatus: data.presenceStatus, lastSeenAt: data.lastSeenAt, version: data.version } : old); toast.success("Você está online."); }, onError: (error) => toast.error(toFriendlyMessage(error)) }); }
export function useSetCourierOffline() { const queryClient = useQueryClient(); return useMutation({ mutationFn: setMyCourierOffline, onSuccess: (data: CourierPresenceResult) => { queryClient.setQueryData(["courier", "operational-context"], (old: any) => old ? { ...old, onlineIntent: data.onlineIntent, presenceStatus: data.presenceStatus, lastSeenAt: data.lastSeenAt, version: data.version } : old); toast.success("Você está offline."); }, onError: (error) => toast.error(toFriendlyMessage(error)) }); }
export function useCourierHeartbeat() { const queryClient = useQueryClient(); return useMutation({ mutationFn: heartbeatMyCourierPresence, onSuccess: (data: CourierPresenceResult) => queryClient.setQueryData(["courier", "operational-context"], (old: any) => old ? { ...old, presenceStatus: data.presenceStatus, lastSeenAt: data.lastSeenAt, version: data.version } : old) }); }

function useDeliveryActionMutation(mutationFn: (input: any) => Promise<DeliveryActionResult>, successMsg: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["courier", "operational-context"] }); queryClient.invalidateQueries({ queryKey: ["store-orders"] }); queryClient.invalidateQueries({ queryKey: ["couriers"] }); toast.success(successMsg); }, onError: (error) => { const code = extractCode(error); if (code === "VERSION_CONFLICT") { toast.error("Esta entrega foi atualizada em outro acesso."); queryClient.invalidateQueries({ queryKey: ["courier", "operational-context"] }); } else toast.error(toFriendlyMessage(error)); } });
}
export function useAcceptDeliveryAssignment() { return useDeliveryActionMutation(acceptMyDeliveryAssignment, "Entrega aceita."); }
export function useDeclineDeliveryAssignment() { return useDeliveryActionMutation(declineMyDeliveryAssignment, "Entrega recusada."); }
export function useConfirmArrivalAtStore() { return useDeliveryActionMutation(confirmMyArrivalAtStore, "Chegada à loja confirmada."); }
export function useConfirmOrderPickup() { return useDeliveryActionMutation(confirmMyOrderPickup, "Pedido coletado."); }
export function useStartDelivery() { return useDeliveryActionMutation(startMyDelivery, "Entrega iniciada."); }
export function useCompleteDelivery() { return useDeliveryActionMutation(completeMyDelivery, "Entrega concluída!"); }
export function useStartDeliveryReturn() { return useDeliveryActionMutation(startMyDeliveryReturn, "Retorno à loja iniciado."); }
export function useCompleteDeliveryReturn() { return useDeliveryActionMutation(completeMyDeliveryReturn, "Pedido devolvido à loja."); }
export function useReportDeliveryOccurrence() { return useDeliveryActionMutation(reportMyDeliveryOccurrence, "Ocorrência registrada."); }

/* ------------------------------------------------------------------ */
/* Lote F — várias entregas, PIN, despacho e ganhos                    */
/* ------------------------------------------------------------------ */

export function useMyDeliveryDetail(deliveryId: string | null | undefined) {
  return useQuery({ queryKey: ["courier", "delivery-detail", deliveryId], queryFn: () => fetchMyDeliveryDetail(deliveryId as string), enabled: !!deliveryId, staleTime: 10000, refetchInterval: 15000 });
}

export function useStoreDeliveryProofSettings(storeId: string | null) {
  return useQuery({ queryKey: ["couriers", "delivery-proof-settings", storeId], queryFn: () => fetchStoreDeliveryProofSettings(storeId), enabled: !!storeId });
}
export function useSetStoreDeliveryProofMode() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { storeId: string | null; mode: "none" | "pin" }) => setStoreDeliveryProofMode(input.storeId, input.mode),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["couriers", "delivery-proof-settings"] }); toast.success("Prova de entrega atualizada."); },
    onError: (error) => toast.error(toFriendlyMessage(error)),
  });
}

export function useStoreDispatchSettings(storeId: string | null) {
  return useQuery({ queryKey: ["couriers", "dispatch-settings", storeId], queryFn: () => fetchStoreDispatchSettings(storeId), enabled: !!storeId });
}
export function useSetStoreDispatchMode() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { storeId: string | null; mode: "manual" | "automatico" }) => setStoreDispatchMode(input.storeId, input.mode),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["couriers", "dispatch-settings"] }); toast.success("Modo de despacho atualizado."); },
    onError: (error) => toast.error(toFriendlyMessage(error)),
  });
}

/**
 * Conclusão com PIN: o resultado de negócio ({ ok:false, error }) volta
 * como dado — quem chama decide a mensagem (tentativas restantes, janela
 * de espera). Só invalidamos e comemoramos quando ok.
 */
export function useCompleteDeliveryWithPin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: completeMyDeliveryWithPin,
    onSuccess: (result) => {
      if (result.ok) {
        queryClient.invalidateQueries({ queryKey: ["courier", "operational-context"] });
        queryClient.invalidateQueries({ queryKey: ["courier", "delivery-detail"] });
        toast.success("Entrega concluída!");
      }
    },
    onError: (error) => { const code = extractCode(error); if (code === "VERSION_CONFLICT") { toast.error("Esta entrega foi atualizada em outro acesso."); queryClient.invalidateQueries({ queryKey: ["courier", "operational-context"] }); } else toast.error(toFriendlyMessage(error)); },
  });
}
export function useCompleteDeliveryWithProofEscape() { return useDeliveryActionMutation(completeMyDeliveryWithProofEscape, "Entrega concluída com motivo registrado."); }

export function useSetStoreCourierPaymentTerms() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: setStoreCourierPaymentTerms,
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["couriers"] }); toast.success("Pagamento do entregador atualizado."); },
    onError: (error) => { const code = extractCode(error); if (code === "VERSION_CONFLICT") { toast.error("O cadastro foi alterado em outro acesso. Recarregando..."); queryClient.invalidateQueries({ queryKey: ["couriers"] }); } else toast.error(toFriendlyMessage(error)); },
  });
}

export function useMyCourierEarnings(from: string, to: string) {
  return useQuery({ queryKey: ["courier", "earnings", from, to], queryFn: () => fetchMyCourierEarnings(from, to), staleTime: FINANCIAL_STALE_MS });
}
export function useStoreCourierEarnings(storeId: string | null, courierId: string | undefined, from: string, to: string, enabled = true) {
  return useQuery({ queryKey: ["couriers", "earnings", storeId, courierId, from, to], queryFn: () => fetchStoreCourierEarnings(storeId, courierId as string, from, to), enabled: enabled && !!storeId && !!courierId });
}
