import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { NotFoundPage } from "./components/feedback/NotFoundPage";
import { RouteErrorScreen } from "./components/feedback/RouteErrorScreen";
import { OPERATIONAL_STALE_MS, QUERY_GC_TIME_MS } from "./lib/query-stale-times";

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // Falha de rede é frequente em celular: uma tentativa extra evita
        // que o usuário veja tela de erro por oscilação momentânea.
        retry: 1,
        // Padrão global = domínio operacional; público e financeiro têm
        // constantes próprias aplicadas nas queries (query-stale-times.ts).
        staleTime: OPERATIONAL_STALE_MS,
        gcTime: QUERY_GC_TIME_MS,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Alinhado ao staleTime global: com 0, todo preload de intenção
    // refazia a busca mesmo com o cache fresco (fetch duplicado a cada
    // hover/navegação); com a janela operacional, preload reaproveita o
    // que já está fresco e só busca o que venceu.
    defaultPreloadStaleTime: OPERATIONAL_STALE_MS,
    defaultNotFoundComponent: NotFoundPage,
    defaultErrorComponent: RouteErrorScreen,
  });

  return router;
};
