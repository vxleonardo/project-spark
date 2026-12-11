import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  cancelStoreIfoodLink,
  fetchStoreIfoodIntegration,
  requestStoreIfoodLink,
} from "./store-ifood.api";
import { OPERATIONAL_STALE_MS } from "@/lib/query-stale-times";

export function useStoreIfoodIntegration(storeId: string | null | undefined) {
  return useQuery({
    queryKey: ["store", storeId, "ifood-integration"],
    queryFn: () => fetchStoreIfoodIntegration(storeId ?? null),
    enabled: Boolean(storeId),
    staleTime: OPERATIONAL_STALE_MS,
  });
}

export function useRequestStoreIfoodLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { storeId: string; merchantId: string }) =>
      requestStoreIfoodLink(input.storeId, input.merchantId),
    onSuccess: (result) => {
      queryClient.setQueryData(["store", result.storeId, "ifood-integration"], result);
      toast.success("Vínculo registrado. A ativação conclui quando a autorização do iFood for confirmada.");
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : "";
      toast.error(
        message.includes("MERCHANT_ALREADY_LINKED")
          ? "Este merchant já está vinculado a outra loja."
          : "Não foi possível registrar o vínculo com o iFood.",
      );
    },
  });
}

export function useCancelStoreIfoodLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { storeId: string }) => cancelStoreIfoodLink(input.storeId),
    onSuccess: (result) => {
      queryClient.setQueryData(["store", result.storeId, "ifood-integration"], result);
      toast.success("Loja desvinculada do iFood. Novos pedidos do canal não serão mais recebidos.");
    },
    onError: () => {
      toast.error("Não foi possível desvincular a loja do iFood.");
    },
  });
}
