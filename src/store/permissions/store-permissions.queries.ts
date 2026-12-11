import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/auth/useAuth";
import {
  isStoreManagerRole,
  permissionsForRoles,
  type AppPermission,
  type AppRole,
} from "@/domain/permissions";
import { FINANCIAL_STALE_MS } from "@/lib/query-stale-times";

export interface StorePermissions {
  roles: AppRole[];
  permissions: AppPermission[];
  isStoreManager: boolean;
  /** true quando veio da RPC do servidor; false = fallback pelo espelho de papéis. */
  fromServer: boolean;
}

type PermissionsPayload = {
  roles?: string[];
  permissions?: string[];
  is_store_manager?: boolean;
};

/**
 * Permissões efetivas do usuário na loja selecionada (RPC
 * `get_my_store_permissions`, lote 0276 — a mesma matriz que as RPCs
 * impõem no servidor). Enquanto a RPC não responde (ou se estiver
 * indisponível), deriva do espelho de papéis globais do contexto de
 * autenticação para a navegação não piscar nem liberar item indevido
 * para papéis restritos conhecidos.
 */
export function useStorePermissions(storeId: string | null | undefined) {
  const { authContext } = useAuth();

  const query = useQuery({
    queryKey: ["store-permissions", storeId],
    enabled: Boolean(storeId),
    staleTime: FINANCIAL_STALE_MS,
    retry: false,
    queryFn: async (): Promise<StorePermissions> => {
      const { data, error } = await (supabase.rpc as any)("get_my_store_permissions", {
        _store_id: storeId,
      });
      if (error) throw error;
      const payload = (data ?? {}) as PermissionsPayload;
      return {
        roles: (payload.roles ?? []) as AppRole[],
        permissions: (payload.permissions ?? []) as AppPermission[],
        isStoreManager: Boolean(payload.is_store_manager),
        fromServer: true,
      };
    },
  });

  const globalRoles = (authContext?.roles ?? []) as AppRole[];
  const fallback: StorePermissions = {
    roles: globalRoles,
    permissions: permissionsForRoles(globalRoles),
    isStoreManager: isStoreManagerRole(globalRoles),
    fromServer: false,
  };

  return { ...query, data: query.data ?? fallback };
}
