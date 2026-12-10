import { supabase } from "@/integrations/supabase/client";

const rpc = supabase.rpc.bind(supabase) as any;

function unwrap<T>(result: { data: unknown; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  if (result.data == null) throw new Error("NOT_FOUND");
  return result.data as T;
}

export type StoreTeamRole = "proprietario" | "gerente" | "atendente" | "cozinha";

export interface StoreTeamMember {
  userId: string;
  fullName: string | null;
  email: string | null;
  role: StoreTeamRole;
  isActive: boolean;
  isSelf: boolean;
  createdAt: string;
}

export const TEAM_ROLE_LABEL: Record<StoreTeamRole, string> = {
  proprietario: "Proprietário",
  gerente: "Gerente",
  atendente: "Atendente",
  cozinha: "Cozinha",
};

export const TEAM_ROLES: StoreTeamRole[] = ["proprietario", "gerente", "atendente", "cozinha"];

/** Traduz os códigos estruturados das RPCs de equipe para a tela. */
export function teamErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (/FORBIDDEN|42501/.test(message)) return "Você não tem permissão para esta ação nesta loja.";
  if (/LAST_OWNER/.test(message)) return "A loja precisa de pelo menos um proprietário ativo.";
  if (/CANNOT_CHANGE_OWN_ROLE/.test(message)) return "Você não pode trocar o próprio papel.";
  if (/CANNOT_CHANGE_OWN_ACCESS/.test(message)) return "Você não pode desativar o próprio acesso.";
  if (/MEMBER_NOT_FOUND/.test(message)) return "Membro não encontrado nesta loja.";
  if (/SEM_PERMISSAO/.test(message)) return "Somente o proprietário pode convidar membros.";
  if (/ULTIMO_PROPRIETARIO/.test(message)) return "A loja precisa de pelo menos um proprietário ativo.";
  if (/DADOS_INVALIDOS/.test(message)) return "Confira nome, e-mail e papel do convite.";
  return "Não foi possível concluir a ação. Tente novamente.";
}

export async function fetchStoreTeamMembers(storeId: string): Promise<StoreTeamMember[]> {
  const payload = unwrap<{ members?: StoreTeamMember[] }>(
    await rpc("list_store_team_members", { _store_id: storeId }),
  );
  return payload.members ?? [];
}

export async function setStoreTeamMemberRole(
  storeId: string,
  userId: string,
  role: StoreTeamRole,
): Promise<void> {
  unwrap(await rpc("set_store_team_member_role", { _store_id: storeId, _user_id: userId, _role: role }));
}

export async function setStoreTeamMemberActive(
  storeId: string,
  userId: string,
  active: boolean,
): Promise<void> {
  unwrap(
    await rpc("set_store_team_member_active", { _store_id: storeId, _user_id: userId, _active: active }),
  );
}
