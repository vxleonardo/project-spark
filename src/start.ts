import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { PUBLIC_SUPABASE_KEY_HEADER } from "./integrations/supabase/public-config";
import { renderErrorPage } from "./lib/error-page";

// Function client middleware also runs while route loaders are rendered on the
// server. Only inspect the persisted browser session after hydration; otherwise
// public SSR routes would try to initialize the browser client without browser
// runtime credentials and fail before their loaders can use their own fallback.
const attachSupabaseAuthInBrowser = createMiddleware({ type: "function" }).client(
  async ({ next }) => {
    if (typeof window === "undefined") return next();

    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      // A chave pública do app acompanha a chamada: o runtime publicado não
      // tem as variáveis SUPABASE_* deste projeto, e o servidor a usa como
      // candidata (validada contra o projeto) ao montar o cliente da
      // requisição — ver server-public-key.server.ts. Fonte única do valor:
      // o cliente público gerado, o mesmo que o navegador já usa.
      const publicKey = (supabase as unknown as { supabaseKey?: string }).supabaseKey;
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      if (typeof publicKey === "string" && publicKey) {
        headers[PUBLIC_SUPABASE_KEY_HEADER] = publicKey;
      }
      return next({ headers });
    } catch (error) {
      console.error("[auth] sessão indisponível no middleware", error);
      return next();
    }
  },
);

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
  functionMiddleware: [attachSupabaseAuthInBrowser],
  requestMiddleware: [errorMiddleware, csrfMiddleware],
}));
