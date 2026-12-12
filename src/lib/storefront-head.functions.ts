import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * Fonte de servidor dos metadados públicos da vitrine (SEO).
 *
 * A rota /loja/$slug carrega os dados no cliente (loader client-only,
 * ssr: false) — sem esta função, o HTML servido a robôs que não executam
 * JS (buscadores em primeira passada, WhatsApp/redes ao montar a prévia
 * do link) saía com título, descrição e OG genéricos da marca, iguais
 * para todas as lojas. O loader da rota chama esta função durante o SSR
 * só para alimentar o head; a experiência do cliente não muda.
 *
 * Devolve o payload público completo (loja + catálogo, os mesmos
 * loaders de servidor que a API pública usa) ou null quando a loja não
 * existe ou o banco está indisponível — o head degrada para o genérico,
 * como antes. O catálogo entra junto porque, com ssr "data-only", o
 * dado desidratado é a primeira pintura do cliente: ele precisa estar
 * completo, não só o suficiente para o head.
 */
const headInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(63)
    .regex(/^[a-z0-9][a-z0-9-]*$/),
});

export const getPublicStorefrontHead = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => headInputSchema.parse(input))
  .handler(async ({ data }) => {
    try {
      const { loadPublicStore, loadPublicCatalog } = await import("@/lib/storefront.server");
      // Loja e catalogo sao independentes (cada loader faz a propria RPC
      // por slug + o proprio signMany): disparar os dois em paralelo corta
      // uma onda sequencial do SSR, que e o TTFB da vitrine. A semantica
      // de erro nao muda: falha do catalogo degrada pra vazio e falha da
      // loja propaga pro catch externo (head generico), como antes.
      const catalogPromise = loadPublicCatalog(data.slug).catch((error: unknown) => {
        console.error(
          "[storefront] head catalog unavailable",
          error instanceof Error ? error.message : "unknown",
        );
        return { categories: [], products: [] };
      });
      const store = await loadPublicStore(data.slug);
      const catalog = await catalogPromise;
      return { store, catalog };
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error
          ? String((error as { code?: unknown }).code ?? "")
          : "";
      if (code !== "not_found") {
        console.error(
          "[storefront] head payload unavailable",
          error instanceof Error ? error.message : "unknown",
        );
      }
      return null;
    }
  });
