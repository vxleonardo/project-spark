import { createServerFn } from "@tanstack/react-start";

/**
 * Origem pública canônica do site (canonical/OG/sitemap).
 *
 * Fonte primária: env de deploy `PUBLIC_SITE_ORIGIN` (servidor) ou
 * `VITE_PUBLIC_SITE_ORIGIN` (build do cliente) — ver .env.example.
 * O domínio atual no Lovable fica apenas como default documentado de
 * transição, até o domínio próprio ser registrado e a env ser apontada
 * para ele; nenhum outro lugar do código deve repetir essa URL.
 */
const DEFAULT_PUBLIC_SITE_ORIGIN = "https://shark-cardapio.lovable.app";

function resolvePublicSiteOrigin(): string {
  const fromBuild = (import.meta as { env?: Record<string, string | undefined> }).env?.[
    "VITE_PUBLIC_SITE_ORIGIN"
  ];
  const fromServer =
    typeof process !== "undefined"
      ? (process.env?.["PUBLIC_SITE_ORIGIN"] ?? process.env?.["VITE_PUBLIC_SITE_ORIGIN"])
      : undefined;
  const candidate = (fromServer || fromBuild || DEFAULT_PUBLIC_SITE_ORIGIN).trim();
  return candidate.replace(/\/+$/, "");
}

export const PUBLIC_SITE_ORIGIN = resolvePublicSiteOrigin();

/** Imagens de compartilhamento social mantidas temporariamente durante a transição visual. */
export const OG_IMAGE_PATH = "/brand/og-image-1200x630.png";
export const TWITTER_IMAGE_PATH = "/brand/twitter-card-1200x600.png";
export const SOCIAL_IMAGE_ALT = "Comandiva — cardápio digital, pedidos, cozinha e entregas";

/**
 * Origem pública da requisição atual (ex.: https://meu-dominio.com).
 * Redes sociais exigem URLs absolutas em og:image — derivamos do request
 * para funcionar em preview, domínio próprio e publicação.
 */
export const getSiteOrigin = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const { getRequestUrl } = await import("@tanstack/react-start/server");
    return getRequestUrl({ xForwardedHost: true, xForwardedProto: true }).origin;
  } catch {
    return PUBLIC_SITE_ORIGIN;
  }
});

/** URL canônica da requisição sem query string ou hash. */
export const getCanonicalUrl = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const { getRequestUrl } = await import("@tanstack/react-start/server");
    const url = getRequestUrl({ xForwardedHost: true, xForwardedProto: true });
    return `${url.origin}${url.pathname}`;
  } catch {
    return `${PUBLIC_SITE_ORIGIN}/`;
  }
});

/** Monta URL absoluta sem corromper URLs externas já completas. */
export function absoluteUrl(origin: string | undefined | null, path: string) {
  if (/^https?:\/\//i.test(path)) return path;
  const safeOrigin = (origin || PUBLIC_SITE_ORIGIN).replace(/\/$/, "");
  const safePath = path.startsWith("/") ? path : `/${path}`;
  return `${safeOrigin}${safePath}`;
}

export function publicUrl(path = "/") {
  return absoluteUrl(PUBLIC_SITE_ORIGIN, path);
}
