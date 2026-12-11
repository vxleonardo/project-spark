import { Link } from "@tanstack/react-router";
import { ArrowLeft, Check, Sparkles } from "lucide-react";
import type { ReactNode } from "react";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";

export function AuthShell({
  title,
  description,
  children,
  footer,
  tone = "calm",
  badge,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  tone?: "calm" | "operational";
  badge?: string;
}) {
  return (
    <main
      data-ui-release="comandiva-auth-redesign-2026-08-20-v2"
      className="relative min-h-dvh overflow-hidden bg-background text-foreground lg:grid lg:grid-cols-[.9fr_1.1fr]"
    >
      {/* Alternar tema: canto superior direito do shell, fora do card,
          visivel em todas as telas de acesso sem deslocar o conteudo. */}
      <ThemeToggle className="absolute right-4 top-4 z-20 sm:right-6 sm:top-6 lg:right-10 lg:top-8" />
      <aside className="relative hidden overflow-hidden border-r border-border bg-surface-muted px-12 py-12 lg:flex lg:flex-col lg:justify-between xl:px-16">
        <div className="pointer-events-none absolute -left-24 top-24 size-80 rounded-full bg-foreground/8 blur-3xl" />
        <div className="pointer-events-none absolute -right-16 bottom-12 size-72 rounded-full bg-brand/10 blur-3xl" />
        <div className="pointer-events-none absolute right-[-9rem] top-[-9rem] size-[28rem] rounded-full border border-brand/10" />
        <div className="pointer-events-none absolute right-[-5rem] top-[-5rem] size-[20rem] rounded-full border border-foreground/8" />

        <Link to="/" className="relative inline-flex w-fit" aria-label="Comandiva, ir para o início">
          <BrandLogo lockup="horizontal" className="h-10 w-auto dark:brightness-0 dark:invert" />
        </Link>

        <div className="relative max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-foreground/10 bg-card px-3.5 py-2 text-xs font-extrabold text-foreground shadow-sm">
            <Sparkles className="size-3.5 text-brand" /> Operação simples por fora
          </span>
          <h2 className="mt-6 text-balance font-display text-5xl font-extrabold leading-[1.02] tracking-[-.045em] text-foreground">
            Cardápio, pedidos, cozinha e entregas conectados.
          </h2>
          <p className="mt-5 max-w-lg text-base leading-7 text-muted-foreground">
            Entre para acompanhar sua loja em uma experiência clara, rápida e feita para a rotina do comércio local.
          </p>
          <div className="mt-8 grid gap-3 text-sm font-semibold text-foreground">
            {[
              "Pedidos organizados em um só fluxo",
              "Equipe acompanhando a mesma operação",
              "Informações da loja fáceis de encontrar",
            ].map((item) => (
              <span key={item} className="inline-flex items-center gap-2.5">
                <span className="flex size-6 items-center justify-center rounded-full bg-brand-soft text-brand">
                  <Check className="size-3.5" />
                </span>
                {item}
              </span>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-muted-foreground">© {new Date().getFullYear()} Comandiva</p>
      </aside>

      <section
        className="relative flex min-h-dvh flex-col overflow-y-auto bg-[radial-gradient(circle_at_100%_0%,color-mix(in_srgb,var(--brand)_8%,transparent),transparent_23rem),radial-gradient(circle_at_0%_100%,color-mix(in_srgb,var(--foreground)_6%,transparent),transparent_22rem),var(--background)] px-4 sm:px-6 lg:px-12 xl:px-16"
        style={{
          paddingTop: "max(1.5rem, env(safe-area-inset-top))",
          paddingBottom: "max(2rem, env(safe-area-inset-bottom))",
        }}
      >
        <div className="pointer-events-none absolute right-[-8rem] top-[-8rem] size-[24rem] rounded-full border border-brand/8" />
        <div className="relative mx-auto flex w-full max-w-lg flex-1 flex-col justify-center py-3 sm:py-8">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Link to="/" className="inline-flex" aria-label="Comandiva, ir para o início">
              <BrandLogo lockup="horizontal" className="h-9 w-auto dark:brightness-0 dark:invert sm:h-10" />
            </Link>
          </div>

          <Link
            to="/"
            className="mb-7 inline-flex min-h-11 w-fit items-center gap-2 rounded-xl px-1 text-sm font-extrabold text-foreground transition hover:text-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <ArrowLeft className="size-4" aria-hidden />
            Voltar ao início
          </Link>

          {badge ? (
            <span className="mb-5 inline-flex w-fit items-center rounded-full border border-foreground/12 bg-brand-soft px-3.5 py-2 text-xs font-extrabold text-foreground shadow-sm">
              {badge}
            </span>
          ) : null}

          <h1
            className={cn(
              "font-display font-extrabold tracking-[-.045em] text-foreground",
              tone === "operational" ? "text-3xl sm:text-4xl" : "text-4xl sm:text-5xl",
            )}
          >
            {title}
          </h1>
          {description ? (
            <p className="mt-3 max-w-md text-base leading-7 text-muted-foreground sm:text-lg">{description}</p>
          ) : null}

          <div className="mt-8 rounded-[26px] border border-border bg-card p-5 shadow-[0_18px_55px_rgba(23,18,22,.08)] sm:p-7">
            {children}
          </div>

          {footer ? <div className="mt-7 text-sm text-muted-foreground">{footer}</div> : null}
        </div>
      </section>
    </main>
  );
}
