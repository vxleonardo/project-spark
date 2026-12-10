import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Lote I: "Previews visuais" era uma página de QA (links para /preview/*)
 * dentro do painel do dono — ferramenta interna, não função de negócio.
 * Superfície removida do admin; os previews seguem acessíveis por URL
 * direta. A rota permanece como redirect para não quebrar links salvos.
 */
export const Route = createFileRoute("/admin/previews")({
  beforeLoad: () => {
    throw redirect({ to: "/admin" });
  },
});
