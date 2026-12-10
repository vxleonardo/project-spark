/**
 * Lote H — Integração iFood da loja (Merchant API).
 *
 * O vínculo é loja × merchant do iFood, com estado de autorização no
 * servidor: a loja informa o ID do merchant e o vínculo nasce
 * "aguardando_autorizacao"; quem promove para "ativo" é o trabalhador
 * da integração, quando as credenciais do app da plataforma operam.
 * Nenhuma credencial do iFood passa pelo navegador.
 */
import { supabase } from "@/integrations/supabase/client";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = supabase.rpc.bind(supabase) as any;

function unwrap<T>(result: { data: unknown; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  if (result.data == null) throw new Error("NOT_FOUND");
  return result.data as T;
}

export type IfoodLinkStatus =
  | "nao_vinculado"
  | "aguardando_autorizacao"
  | "ativo"
  | "erro"
  | "desvinculado";

export interface StoreIfoodIntegration {
  storeId: string;
  channel: "ifood";
  status: IfoodLinkStatus;
  merchantId: string | null;
  merchantName: string | null;
  lastEventAt: string | null;
  lastPollAt: string | null;
  lastError: string | null;
  canManage: boolean;
}

export async function fetchStoreIfoodIntegration(
  storeId: string | null,
): Promise<StoreIfoodIntegration> {
  return unwrap<StoreIfoodIntegration>(
    await rpc("get_my_store_ifood_integration", { _store_id: storeId }),
  );
}

export async function requestStoreIfoodLink(
  storeId: string | null,
  merchantId: string,
): Promise<StoreIfoodIntegration> {
  return unwrap<StoreIfoodIntegration>(
    await rpc("request_store_ifood_link", { _store_id: storeId, _merchant_id: merchantId }),
  );
}

export async function cancelStoreIfoodLink(
  storeId: string | null,
): Promise<StoreIfoodIntegration> {
  return unwrap<StoreIfoodIntegration>(
    await rpc("cancel_store_ifood_link", { _store_id: storeId }),
  );
}
