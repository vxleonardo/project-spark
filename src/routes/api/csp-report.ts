import { createFileRoute } from "@tanstack/react-router";

/**
 * Destino dos relatorios da CSP estrita em Report-Only (Perfeicao C2/C1).
 *
 * Recebe os dois formatos que os navegadores enviam:
 * - legado `report-uri` (application/csp-report): { "csp-report": {...} }
 * - Reporting API `report-to` (application/reports+json): [{ type, body }]
 *
 * Privacidade: registra SOMENTE diretiva violada e URLs reduzidas a
 * origem+caminho (sem query/fragmento — podem carregar tokens/ids).
 * Nada e persistido: vai pro log estruturado do servidor (console.warn),
 * que e a fonte de coleta ate existir um coletor dedicado.
 */

const MAX_BODY_BYTES = 16 * 1024;

function reduceUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0) return null;
  if (value === "inline" || value === "eval" || value === "data" || value === "blob") return value;
  try {
    const url = new URL(value);
    return `${url.origin}${url.pathname}`;
  } catch {
    return null;
  }
}

function logViolation(source: Record<string, unknown>) {
  console.warn(
    "[csp-report]",
    JSON.stringify({
      directive:
        (source["effective-directive"] as string) ??
        (source.effectiveDirective as string) ??
        (source["violated-directive"] as string) ??
        (source.violatedDirective as string) ??
        "unknown",
      blockedUri: reduceUrl(source["blocked-uri"] ?? source.blockedURL),
      documentUri: reduceUrl(source["document-uri"] ?? source.documentURL),
      disposition: source.disposition ?? "report",
    }),
  );
}

export const Route = createFileRoute("/api/csp-report")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.text();
        if (raw.length > MAX_BODY_BYTES) return new Response(null, { status: 413 });

        try {
          const parsed: unknown = JSON.parse(raw || "null");
          if (Array.isArray(parsed)) {
            for (const entry of parsed) {
              const body = (entry as { body?: unknown })?.body;
              if (body && typeof body === "object") logViolation(body as Record<string, unknown>);
            }
          } else if (parsed && typeof parsed === "object") {
            const legacy = (parsed as { "csp-report"?: unknown })["csp-report"];
            if (legacy && typeof legacy === "object") {
              logViolation(legacy as Record<string, unknown>);
            }
          }
        } catch {
          // Relatorio malformado: ignora em silencio (endpoint nao pode
          // virar fonte de erro pro navegador nem de ruido explorable).
        }

        return new Response(null, { status: 204 });
      },
    },
  },
});
