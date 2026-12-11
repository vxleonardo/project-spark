import { createFileRoute } from "@tanstack/react-router";

import { publicCorsHeaders } from "@/lib/public-cors.server";

function cors(request: Request) {
  return publicCorsHeaders(request, { methods: "POST, OPTIONS", cacheControl: "private, max-age=30" });
}

function json(request: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...cors(request) },
  });
}

const MAX_BODY_BYTES = 4 * 1024;

export const Route = createFileRoute("/api/public/storefront/$slug/recomendacoes")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => new Response(null, { status: 204, headers: cors(request) }),
      POST: async ({ request, params }) => {
        const raw = await request.text();
        if (raw.length > MAX_BODY_BYTES) return json(request, { error: "payload_too_large" }, 413);

        let body: unknown;
        try {
          body = JSON.parse(raw || "{}");
        } catch {
          return json(request, { error: "invalid_request" }, 400);
        }

        const productIds = Array.isArray((body as Record<string, unknown>)?.productIds)
          ? ((body as Record<string, unknown>).productIds as unknown[])
          : [];

        const mod = await import("@/lib/storefront-recommendations.server");
        try {
          const result = await mod.loadStorefrontRecommendations(
            params.slug,
            productIds.filter((id): id is string => typeof id === "string"),
          );
          return json(request, result);
        } catch (error) {
          console.error("[api/public/storefront/recomendacoes] failed", error);
          return json(request, { error: "unavailable" }, 503);
        }
      },
    },
  },
});
