import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Lote I: "Previews visuais" era uma página de QA (links para /preview/*)
 * dentro do painel do dono — ferramenta interna, não função de negócio.
 * F1: as rotas públicas /preview/* e /design-system foram removidas de vez
 * (andaime de QA fora do ar público); esta rota segue como redirect para
 * /admin para não quebrar links salvos.
 */
export const Route = createFileRoute("/admin/previews")({
  beforeLoad: () => {
    throw redirect({ to: "/admin" });
  },
});
