import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Lote I: a tela "Operação" era um recorte da Visão geral (mesmos dados,
 * mesma lista de lojas que exigem atenção). Superfície removida — a rota
 * permanece como redirect para não quebrar links salvos.
 */
export const Route = createFileRoute("/admin/operacao")({
  beforeLoad: () => {
    throw redirect({ to: "/admin" });
  },
});
