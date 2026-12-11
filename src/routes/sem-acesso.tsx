import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { LifeBuoy } from "lucide-react";
import { useState } from "react";

import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { routeForContext } from "@/auth/auth.redirects";
import { AUTH_ROUTES } from "@/auth/auth.routes";
import { useAuth } from "@/auth/useAuth";

export const Route = createFileRoute("/sem-acesso")({
  head: () => ({
    meta: [
      { title: "Acesso indisponível | Comandiva" },
      {
        name: "description",
        content: "Sua conta não tem acesso liberado no momento na Comandiva.",
      },
      { property: "og:title", content: "Acesso indisponível | Comandiva" },
      { property: "og:description", content: "Sua conta não tem acesso liberado no momento." },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: NoAccessPage,
});

function NoAccessPage() {
  const { signOut, refreshAuthContext } = useAuth();
  const navigate = useNavigate();
  const [retrying, setRetrying] = useState(false);
  const [retryFailed, setRetryFailed] = useState(false);

  async function handleRetry() {
    if (retrying) return;
    setRetrying(true);
    setRetryFailed(false);
    try {
      const context = await refreshAuthContext();
      if (context?.profile_active) {
        await navigate({ to: routeForContext(context) as never, replace: true });
        return;
      }
      setRetryFailed(true);
    } finally {
      setRetrying(false);
    }
  }

  return (
    <AuthShell
      title="Acesso indisponível"
      description="Sua conta existe, mas não há acesso liberado neste momento."
      footer={
        <Link to="/" className="inline-flex min-h-11 items-center underline underline-offset-4">
          Voltar ao início
        </Link>
      }
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-lg border border-border bg-surface-muted p-4 text-sm text-muted-foreground">
          <LifeBuoy className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
          <p>
            Fale com o responsável pela sua loja ou com o suporte da Comandiva para regularizar o seu
            acesso. Assim que liberado, basta entrar novamente.
          </p>
        </div>
        {retryFailed ? (
          <p role="status" className="text-sm font-medium text-danger">
            Ainda não conseguimos liberar o seu acesso. Tente de novo em instantes ou saia e entre
            novamente.
          </p>
        ) : null}
        <Button
          className="h-14 w-full rounded-2xl bg-brand text-base font-extrabold text-brand-foreground shadow-[0_10px_24px_rgba(255,77,0,.20)] hover:bg-brand-strong"
          loading={retrying}
          loadingLabel="Tentando de novo"
          onClick={() => void handleRetry()}
        >
          {retrying ? "Tentando de novo…" : "Tentar de novo"}
        </Button>
        <Button
          variant="outline"
          className="h-12 w-full"
          onClick={() =>
            void signOut("local").then(() => navigate({ to: AUTH_ROUTES.storeSignIn as never }))
          }
        >
          Sair e entrar de novo
        </Button>
      </div>
    </AuthShell>
  );
}
