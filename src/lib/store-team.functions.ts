import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Convite de membro da equipe da loja (Lote D / LJ-8).
 *
 * A autorização (team.invite — só o proprietário), a criação da conta no
 * Auth e o vínculo do papel executam na Edge Function do Supabase
 * externo; o servidor do app apenas encaminha o token do usuário já
 * validado. A senha temporária de uma conta nova é retornada uma única
 * vez nesta resposta e nunca é persistida ou logada pelo app.
 */
const inviteSchema = z.object({
  storeId: z.string().uuid(),
  fullName: z.string().trim().min(3).max(100),
  email: z.string().trim().email().max(160),
  role: z.enum(["proprietario", "gerente", "atendente", "cozinha"]),
});

export interface InviteStoreTeamMemberResult {
  userId: string;
  email: string;
  role: "proprietario" | "gerente" | "atendente" | "cozinha";
  created: boolean;
  temporaryPassword: string | null;
  previousRole: string | null;
}

export const inviteStoreTeamMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => inviteSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { invokePediuBackendAction, PediuBackendApiError } = await import(
      "@/integrations/supabase/client.server"
    );

    try {
      return await invokePediuBackendAction<InviteStoreTeamMemberResult>(
        { action: "invite_store_team_member", input: data },
        { accessToken: context.accessToken },
      );
    } catch (error) {
      if (error instanceof PediuBackendApiError) {
        switch (error.code) {
          case "unauthorized":
            throw new Error("NAO_AUTORIZADO");
          case "forbidden":
            throw new Error("SEM_PERMISSAO");
          case "invalid_input":
            throw new Error("DADOS_INVALIDOS");
          case "last_owner":
            throw new Error("ULTIMO_PROPRIETARIO");
          default:
            break;
        }
      }
      console.error("[store-team] invite via Edge failed");
      throw new Error("FALHA_CONVITE");
    }
  });
