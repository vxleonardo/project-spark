import { Link, createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Mail } from "lucide-react";
import { useState } from "react";

import { AuthAlert } from "@/components/auth/AuthAlert";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AUTH_MESSAGES, mapAuthError } from "@/auth/auth.errors";
import { AUTH_ROUTES } from "@/auth/auth.routes";
import { useAuth } from "@/auth/useAuth";

export const Route = createFileRoute("/recuperar-acesso")({
  head: () => ({
    meta: [
      { title: "Recuperar acesso | Comandiva" },
      {
        name: "description",
        content: "Receba um link por e-mail para redefinir a senha da sua conta Comandiva.",
      },
      { property: "og:title", content: "Recuperar acesso | Comandiva" },
      { property: "og:description", content: "Redefina a senha da sua conta Comandiva." },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: RecoveryPage,
});

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function RecoveryPage() {
  const { sendPasswordRecovery } = useAuth();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const normalizedEmail = email.trim();
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setError("Informe um e-mail válido — por exemplo, seu@email.com.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await sendPasswordRecovery(normalizedEmail);
      setSent(true);
    } catch (cause) {
      // Só distinguimos "enviado" de "falha de envio" (rede/serviço).
      // Se a conta existe ou não, a mensagem de sucesso continua a mesma.
      setError(mapAuthError(cause, AUTH_MESSAGES.recoverySendFailed));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Recuperar acesso"
      description="Informe o e-mail da sua conta. Se existir uma conta, enviaremos um link de redefinição."
      footer={
        <Link
          to={AUTH_ROUTES.storeSignIn}
          search={{ retorno: undefined }}
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          Voltar para o login
        </Link>
      }
    >
      {sent ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-lg border border-success/30 bg-success-soft p-4 text-sm text-success"
        >
          <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p>
            Se existir uma conta com esse e-mail, o link de redefinição foi enviado. Verifique também
            a caixa de spam.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {error ? <AuthAlert message={error} /> : null}
          <div className="space-y-2.5">
            <Label htmlFor="recovery-email" className="text-sm font-bold text-foreground">
              E-mail
            </Label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-foreground"
                aria-hidden
              />
              <Input
                id="recovery-email"
                type="email"
                inputMode="email"
                enterKeyHint="go"
                autoComplete="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (error) setError(null);
                }}
                disabled={busy}
                autoFocus
                placeholder="seu@email.com"
                aria-invalid={error ? true : undefined}
                className="h-14 rounded-2xl border-input bg-surface pl-12 text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:border-foreground/45 focus-visible:ring-foreground/12"
              />
            </div>
          </div>
          <Button
            type="submit"
            loading={busy}
            loadingLabel="Enviando"
            className="h-14 w-full rounded-2xl bg-brand text-base font-extrabold text-brand-foreground shadow-[0_10px_24px_rgba(255,77,0,.20)] hover:bg-brand-strong"
            size="lg"
          >
            {busy ? "Enviando…" : "Enviar link"}
          </Button>
          <p className="text-sm text-muted-foreground">
            Entregadores não usam e-mail. Peça a redefinição ao responsável da sua loja.
          </p>
        </form>
      )}
    </AuthShell>
  );
}
