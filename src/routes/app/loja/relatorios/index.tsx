import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Lote I: esta rota era uma cópia byte a byte de
 * `relatorios/entregas/index.tsx` (LJ-3) — duas implementações da mesma
 * tela. A implementação única é a de Entregas (é para onde a navegação
 * aponta); a raiz permanece como redirect para links salvos.
 */
export const Route = createFileRoute("/app/loja/relatorios/")({
  beforeLoad: () => {
    throw redirect({ to: "/app/loja/relatorios/entregas" });
  },
});
