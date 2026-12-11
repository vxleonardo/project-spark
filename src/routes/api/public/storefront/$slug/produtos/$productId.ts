import { createFileRoute } from "@tanstack/react-router";

import { publicCorsHeaders } from "@/lib/public-cors.server";

function cors(request: Request) {
  return publicCorsHeaders(request, {
    methods: "GET, OPTIONS",
    cacheControl: "public, max-age=30, s-maxage=60, stale-while-revalidate=300",
  });
}

function json(request: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...cors(request) },
  });
}

export const Route = createFileRoute("/api/public/storefront/$slug/produtos/$productId")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => new Response(null, { status: 204, headers: cors(request) }),
      GET: async ({ request, params }) => {
        const mod = await import("@/lib/storefront.server");
        try {
          const detail = await mod.loadPublicProduct(params.slug, params.productId);
          return json(request, detail);
        } catch (error) {
          if (error instanceof mod.StorefrontError) {
            return json(request, { error: error.code }, error.code === "not_found" ? 404 : 503);
          }
          console.error("[api/public/storefront/produto] failed", error);
          return json(request, { error: "invalid_request" }, 400);
        }
      },
    },
  },
});
