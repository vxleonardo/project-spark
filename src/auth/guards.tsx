import { Navigate, useLocation, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useState, type ReactNode } from "react";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { StoreScopeProvider } from "@/store-scope/StoreScopeProvider";

import { AUTH_ROUTES } from "./auth.routes";
import type { AccountEnvironment } from "./auth.types";
import { routeForContext } from "./auth.redirects";
import { useAuth } from "./useAuth";

/**
 * Guards são proteção de experiência. Eles NÃO substituem RLS,
 * autorização por ação nem validação no servidor.
 */

export function AuthLoadingBoundary({ children }: { children: ReactNode }) {
  const { isInitializing } = useAuth();
  if (isInitializing) {
    return (
      <div
        className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background px-6"
        role="status"
        aria-live="polite"
      >
        <BrandLogo lockup="horizontal" className="h-10 w-auto dark:brightness-0 dark:invert" />
        <Loader2 className="size-8 animate-spin text-brand" aria-hidden />
        <span className="text-sm font-medium text-muted-foreground">Carregando…</span>
      </div>
    );
  }
  return <>{children}</>;
}

/**
 * Sessão válida, mas o contexto de acesso não carregou (ex.: a consulta do
 * contexto falhou). Em vez de jogar a pessoa entre a tela de login e a de
 * "sem acesso" num ciclo sem explicação, mostramos o erro com duas saídas:
 * tentar de novo ou sair e entrar de novo.
 */
export function AuthContextErrorState({ signIn }: { signIn?: string }) {
  const { refreshAuthContext, signOut } = useAuth();
  const navigate = useNavigate();
  const [retrying, setRetrying] = useState(false);
  const [leaving, setLeaving] = useState(false);

  async function handleRetry() {
    if (retrying) return;
    setRetrying(true);
    try {
      const context = await refreshAuthContext();
      if (context?.profile_active) {
        await navigate({ to: routeForContext(context) as never, replace: true });
      }
    } finally {
      setRetrying(false);
    }
  }

  async function handleSignOut() {
    if (leaving) return;
    setLeaving(true);
    await signOut("local");
    if (signIn) {
      await navigate({ to: signIn as never, search: { retorno: undefined } as never, replace: true });
    }
    setLeaving(false);
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10 text-foreground">
      <div className="w-full max-w-md rounded-[26px] border border-border bg-card p-6 shadow-[0_18px_55px_rgba(23,18,22,.08)] sm:p-8">
        <BrandLogo lockup="horizontal" className="h-9 w-auto dark:brightness-0 dark:invert" />
        <h1 className="mt-6 font-display text-2xl font-extrabold tracking-[-.03em]">
          Não conseguimos carregar o seu acesso
        </h1>
        <p className="mt-3 text-base leading-7 text-muted-foreground">
          Você entrou, mas algo falhou ao buscar as suas informações. Isso pode ser uma falha
          passageira de conexão. Tente de novo — se continuar, saia e entre novamente.
        </p>
        <div className="mt-7 space-y-3">
          <button
            type="button"
            onClick={() => void handleRetry()}
            disabled={retrying || leaving}
            className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-brand px-5 text-base font-extrabold text-brand-foreground shadow-[0_10px_24px_rgba(255,77,0,.20)] transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
          >
            {retrying ? (
              <>
                <Loader2 className="size-5 animate-spin" aria-hidden /> Tentando de novo…
              </>
            ) : (
              "Tentar de novo"
            )}
          </button>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={retrying || leaving}
            className="inline-flex h-14 w-full items-center justify-center rounded-2xl border border-input bg-card px-5 text-base font-extrabold text-foreground transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
          >
            {leaving ? "Saindo…" : "Sair e entrar de novo"}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Contexto de acesso ainda carregando (ex.: a consulta acabou de ser
 * disparada pelo login). Mostrar a tela de erro aqui criava um flash de
 * "não conseguimos carregar o seu acesso" em logins saudáveis — o erro só
 * aparece quando a carga terminou sem contexto.
 */
export function AuthContextLoadingState() {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background px-6"
      role="status"
      aria-live="polite"
    >
      <BrandLogo lockup="horizontal" className="h-10 w-auto dark:brightness-0 dark:invert" />
      <Loader2 className="size-8 animate-spin text-brand" aria-hidden />
      <span className="text-sm font-medium text-muted-foreground">Carregando…</span>
    </div>
  );
}

export function RequireAuth({ children, signIn }: { children: ReactNode; signIn: string }) {
  const { isAuthenticated, authContext, isInitializing, isLoadingContext } = useAuth();
  const location = useLocation();
  if (isInitializing) return <AuthLoadingBoundary>{null}</AuthLoadingBoundary>;
  if (!isAuthenticated) {
    return <Navigate to={signIn} search={{ retorno: location.pathname }} replace />;
  }
  if (!authContext) {
    if (isLoadingContext) return <AuthContextLoadingState />;
    return <AuthContextErrorState signIn={signIn} />;
  }
  if (!authContext.profile_active) {
    return <Navigate to={AUTH_ROUTES.noAccess} replace />;
  }
  return <>{children}</>;
}

export function RequireEnvironment({
  environment,
  children,
}: {
  environment: AccountEnvironment;
  children: ReactNode;
}) {
  const { authContext, isLoadingContext } = useAuth();
  if (!authContext) {
    if (isLoadingContext) return <AuthContextLoadingState />;
    return <AuthContextErrorState />;
  }
  if (authContext.account_environment !== environment) {
    return <Navigate to={routeForContext(authContext)} replace />;
  }
  if (environment === "store") {
    return <StoreScopeProvider>{children}</StoreScopeProvider>;
  }
  return <>{children}</>;
}

/** Nenhuma rota autenticada abre enquanto a troca inicial estiver pendente. */
export function RequirePasswordChangeCompleted({ children }: { children: ReactNode }) {
  const { authContext } = useAuth();
  if (authContext?.requires_password_change) {
    return <Navigate to={AUTH_ROUTES.initialPasswordChange} replace />;
  }
  return <>{children}</>;
}

export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, authContext, isInitializing, isLoadingContext } = useAuth();
  if (isInitializing) return <AuthLoadingBoundary>{null}</AuthLoadingBoundary>;
  if (isAuthenticated && authContext) {
    return <Navigate to={routeForContext(authContext)} replace />;
  }
  if (isAuthenticated && !authContext) {
    // Contexto ainda carregando (pós-login): esperar, sem flash de erro.
    if (isLoadingContext) return <AuthContextLoadingState />;
    // Sessão válida sem contexto: mostrar o login de novo criava o ciclo
    // login → sem-acesso → login. Aqui a pessoa vê o erro e as saídas.
    return <AuthContextErrorState />;
  }
  return <>{children}</>;
}
