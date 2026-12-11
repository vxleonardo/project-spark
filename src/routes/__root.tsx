import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import comandivaCss from "../comandiva-theme.css?url";
import tasteSkillCss from "../taste-skill-polish.css?url";
import merchantUiverseCss from "../merchant-uiverse-polish.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AuthProvider } from "@/auth/AuthProvider";
import { SkipToContent } from "@/components/a11y/SkipToContent";
import { AppErrorScreen, classifyAppError, recoverFromStaleBuild } from "@/components/feedback/AppErrorScreen";
import { NotFoundPage } from "@/components/feedback/NotFoundPage";
import { RouteProgress } from "@/components/feedback/RouteProgress";
import { Toaster } from "@/components/ui/sonner";
import { EXPECTED_SUPABASE_URL } from "@/integrations/supabase/public-config";
import { getPublicSupabaseBrowserConfig } from "@/integrations/supabase/public-config.functions";
import type { PublicSupabaseBrowserConfig } from "@/integrations/supabase/public-config";
import { ThemeProvider, themeInitScript, useTheme } from "@/lib/theme";
import {
  OG_IMAGE_PATH,
  PUBLIC_SITE_ORIGIN,
  SOCIAL_IMAGE_ALT,
  TWITTER_IMAGE_PATH,
  absoluteUrl,
  getCanonicalUrl,
} from "@/lib/site.functions";

const defaultDescription =
  "Cardápio digital, pedidos, cozinha, entregas e gestão em uma plataforma completa para restaurantes, lanchonetes, pizzarias e comércio local.";

/**
 * Fallback quando o bootstrap público do Supabase falha: usa a URL pública
 * central do projeto (public-config.ts, derivada da env documentada
 * VITE_SUPABASE_URL em .env.example) — nunca uma URL literal de projeto aqui.
 * Sem chave publicável o app degrada para as telas de erro/recuperação.
 */
const unavailableSupabaseConfig: PublicSupabaseBrowserConfig = {
  url: EXPECTED_SUPABASE_URL,
  publishableKey: null,
};

function serializeSupabaseBootstrap(config: PublicSupabaseBrowserConfig) {
  const serialized = JSON.stringify(config).replace(/</g, "\\u003c");
  return `window.__COMANDIVA_SUPABASE__=${serialized};`;
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  const kind = classifyAppError(error);

  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  useEffect(() => {
    if (kind === "stale_build") recoverFromStaleBuild();
  }, [kind]);

  return (
    <AppErrorScreen
      kind={kind}
      detail={import.meta.env.DEV && error instanceof Error ? (error.stack ?? error.message) : undefined}
      onRetry={() => {
        void router.invalidate();
        reset();
      }}
    />
  );
}

/**
 * Fontes (F1 -> Perfeicao C2/C1): apenas variantes efetivamente usadas —
 * Inter 400-800 (font-black/900 resolve para 800, como ja acontecia) e
 * Barlow Condensed 700/800 (600 nao tinha nenhum uso com font-condensed).
 * Agora self-hosted: WOFF2 subset latin em public/fonts/, declarados via
 * @font-face em src/styles.css — sem Google Fonts no caminho critico.
 * Preload so da Inter (fonte do corpo/LCP); a Barlow carrega sob demanda.
 */
const INTER_FONT_PRELOAD = "/fonts/inter-latin.woff2";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: async () => {
    const [canonicalUrl, supabaseConfig] = await Promise.all([
      getCanonicalUrl(),
      getPublicSupabaseBrowserConfig().catch((error) => {
        console.error("[Supabase] public browser bootstrap unavailable", error);
        return unavailableSupabaseConfig;
      }),
    ]);
    return { canonicalUrl, supabaseConfig };
  },
  head: ({ loaderData }) => {
    const canonicalUrl = loaderData?.canonicalUrl || `${PUBLIC_SITE_ORIGIN}/`;
    let siteOrigin = PUBLIC_SITE_ORIGIN;
    try {
      siteOrigin = new URL(canonicalUrl).origin;
    } catch {
      // Mantém o fallback oficial da publicação atual.
    }
    const ogImage = absoluteUrl(siteOrigin, OG_IMAGE_PATH);
    const twitterImage = absoluteUrl(siteOrigin, TWITTER_IMAGE_PATH);
    const logo = absoluteUrl(siteOrigin, "/brand/android-icon-512x512.png");

    return {
      meta: [
        { charSet: "utf-8" },
        { title: "Comandiva · Cardápio digital para o seu negócio" },
        { name: "description", content: defaultDescription },
        { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
        { name: "author", content: "Comandiva" },
        { name: "application-name", content: "Comandiva" },
        { name: "theme-color", content: "#FAF8F7" },
        { name: "color-scheme", content: "light dark" },
        { name: "format-detection", content: "telephone=no" },
        { name: "mobile-web-app-capable", content: "yes" },
        { name: "apple-mobile-web-app-capable", content: "yes" },
        { name: "apple-mobile-web-app-status-bar-style", content: "default" },
        { name: "apple-mobile-web-app-title", content: "Comandiva" },
        { name: "msapplication-TileColor", content: "#FF4D00" },
        { property: "og:site_name", content: "Comandiva" },
        { property: "og:locale", content: "pt_BR" },
        { property: "og:type", content: "website" },
        { property: "og:url", content: canonicalUrl },
        { property: "og:image", content: ogImage },
        { property: "og:image:secure_url", content: ogImage },
        { property: "og:image:type", content: "image/png" },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:alt", content: SOCIAL_IMAGE_ALT },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:image", content: twitterImage },
        { name: "twitter:image:alt", content: SOCIAL_IMAGE_ALT },
      ],
      links: [
        { rel: "canonical", href: canonicalUrl },
        // A API pública (Supabase) é a origem crítica de dados de todas as
        // superfícies: preconnect economiza DNS+TLS na primeira chamada.
        { rel: "preconnect", href: EXPECTED_SUPABASE_URL, crossOrigin: "anonymous" },
        { rel: "dns-prefetch", href: EXPECTED_SUPABASE_URL },
        { rel: "stylesheet", href: appCss },
        { rel: "stylesheet", href: comandivaCss },
        { rel: "stylesheet", href: tasteSkillCss },
        { rel: "stylesheet", href: merchantUiverseCss },
        {
          rel: "preload",
          as: "font",
          type: "font/woff2",
          href: INTER_FONT_PRELOAD,
          crossOrigin: "anonymous",
        },
        { rel: "icon", href: "/favicon.ico", sizes: "any" },
        { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
        { rel: "icon", href: "/brand/favicon-32x32.png", type: "image/png", sizes: "32x32" },
        { rel: "icon", href: "/brand/favicon-16x16.png", type: "image/png", sizes: "16x16" },
        { rel: "apple-touch-icon", href: "/brand/apple-touch-icon-180x180.png", sizes: "180x180" },
        { rel: "manifest", href: "/site.webmanifest" },
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "Organization",
                "@id": `${siteOrigin}/#organization`,
                name: "Comandiva",
                url: `${siteOrigin}/`,
                logo: {
                  "@type": "ImageObject",
                  url: logo,
                  width: 512,
                  height: 512,
                },
                description: defaultDescription,
              },
              {
                "@type": "WebSite",
                "@id": `${siteOrigin}/#website`,
                url: `${siteOrigin}/`,
                name: "Comandiva",
                description: defaultDescription,
                inLanguage: "pt-BR",
                publisher: { "@id": `${siteOrigin}/#organization` },
              },
              {
                "@type": "WebApplication",
                "@id": `${siteOrigin}/#app`,
                name: "Comandiva",
                url: `${siteOrigin}/`,
                applicationCategory: "BusinessApplication",
                operatingSystem: "Web",
                inLanguage: "pt-BR",
                description: defaultDescription,
                image: ogImage,
                featureList: [
                  "Cardápio digital",
                  "Gestão de pedidos",
                  "Operação de cozinha",
                  "Entregas próprias",
                  "Relatórios operacionais",
                  "Gestão multi-loja",
                ],
                publisher: { "@id": `${siteOrigin}/#organization` },
              },
            ],
          }),
        },
      ],
    };
  },

  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundPage,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function ThemedToaster() {
  const { theme } = useTheme();
  return <Toaster position="top-center" richColors closeButton theme={theme} />;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { supabaseConfig } = Route.useLoaderData();

  useEffect(() => {
    function onRejection(event: PromiseRejectionEvent) {
      if (classifyAppError(event.reason) === "stale_build") recoverFromStaleBuild();
    }
    window.addEventListener("unhandledrejection", onRejection);
    return () => window.removeEventListener("unhandledrejection", onRejection);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <script
        id="comandiva-supabase-public-config"
        dangerouslySetInnerHTML={{ __html: serializeSupabaseBootstrap(supabaseConfig) }}
      />
      <ThemeProvider>
        <AuthProvider>
          <SkipToContent />
          <RouteProgress />
          <div id="conteudo">
            <Outlet />
          </div>
          <ThemedToaster />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
