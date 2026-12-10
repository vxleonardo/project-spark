import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { inviteStoreTeamMember, type InviteStoreTeamMemberResult } from "@/lib/store-team.functions";
import {
  fetchStoreTeamMembers,
  setStoreTeamMemberActive,
  setStoreTeamMemberRole,
  teamErrorMessage,
  type StoreTeamRole,
} from "./team.api";

export function useStoreTeamMembers(storeId: string | null) {
  return useQuery({
    queryKey: ["store-team", storeId],
    queryFn: () => fetchStoreTeamMembers(storeId as string),
    enabled: Boolean(storeId),
    retry: false,
  });
}

export function useStoreTeamActions(storeId: string | null) {
  const queryClient = useQueryClient();
  const inviteFn = useServerFn(inviteStoreTeamMember);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["store-team", storeId] });
    void queryClient.invalidateQueries({ queryKey: ["store-permissions", storeId] });
  };

  const invite = useMutation({
    mutationFn: (input: { fullName: string; email: string; role: StoreTeamRole }) =>
      inviteFn({ data: { storeId: storeId as string, ...input } }) as Promise<InviteStoreTeamMemberResult>,
    onSuccess: () => invalidate(),
    onError: (error) => toast.error(teamErrorMessage(error)),
  });

  const changeRole = useMutation({
    mutationFn: (input: { userId: string; role: StoreTeamRole }) =>
      setStoreTeamMemberRole(storeId as string, input.userId, input.role),
    onSuccess: () => {
      invalidate();
      toast.success("Papel atualizado.");
    },
    onError: (error) => toast.error(teamErrorMessage(error)),
  });

  const setActive = useMutation({
    mutationFn: (input: { userId: string; active: boolean }) =>
      setStoreTeamMemberActive(storeId as string, input.userId, input.active),
    onSuccess: (_data, input) => {
      invalidate();
      toast.success(input.active ? "Acesso reativado." : "Acesso desativado.");
    },
    onError: (error) => toast.error(teamErrorMessage(error)),
  });

  return { invite, changeRole, setActive };
}
