import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Check, Copy, MailPlus, ShieldAlert, UsersRound } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import type { InviteStoreTeamMemberResult } from "@/lib/store-team.functions";
import { useStorePermissions } from "@/store/permissions/store-permissions.queries";
import { useStoreScope } from "@/store-scope/StoreScopeProvider";
import { TEAM_ROLE_LABEL, TEAM_ROLES, type StoreTeamMember, type StoreTeamRole } from "@/store/team/team.api";
import { useStoreTeamActions, useStoreTeamMembers } from "@/store/team/useTeam";

export const Route = createFileRoute("/app/loja/equipe")({
  head: () => ({
    meta: [
      { title: "Equipe | Comandiva" },
      { name: "description", content: "Membros e papéis de acesso da loja." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: StoreTeamPage,
});

function StoreTeamPage() {
  const { storeId, selectedStore } = useStoreScope();
  const permissions = useStorePermissions(storeId);
  const membersQuery = useStoreTeamMembers(storeId);
  const actions = useStoreTeamActions(storeId);

  const canInvite = permissions.data.permissions.includes("team.invite");
  const canChangeRole = permissions.data.permissions.includes("team.change_role");
  const canDisable = permissions.data.permissions.includes("team.disable");

  if (!storeId) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
        <EmptyState title="Escolha uma loja" description="Selecione a loja para ver a equipe." />
      </div>
    );
  }

  const members = membersQuery.data ?? [];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
      <header>
        <p className="text-xs font-black uppercase tracking-[.14em] text-brand">Gestão</p>
        <h1 className="mt-1 font-display text-3xl font-black tracking-tight">Equipe</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Quem acessa {selectedStore?.name ?? "a loja"} e o que cada pessoa pode fazer. Entregadores são
          gerenciados em Entregas.
        </p>
      </header>

      {canInvite ? (
        <InviteCard
          pending={actions.invite.isPending}
          onInvite={(input) => actions.invite.mutateAsync(input).catch(() => null)}
        />
      ) : null}

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UsersRound className="size-5 text-brand" /> Membros da loja
          </CardTitle>
          <CardDescription>
            {membersQuery.isLoading
              ? "Carregando a equipe…"
              : `${members.length} pessoa(s) com acesso a esta loja.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {membersQuery.isError ? (
            <ErrorState
              title="Não foi possível carregar a equipe"
              description="Confira sua conexão e tente de novo."
              onRetry={() => void membersQuery.refetch()}
            />
          ) : membersQuery.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="h-16 animate-pulse rounded-xl border border-border bg-surface-muted" />
              ))}
            </div>
          ) : members.length === 0 ? (
            <EmptyState
              title="Nenhum membro encontrado"
              description="Convide a primeira pessoa usando o formulário acima."
            />
          ) : (
            members.map((member) => (
              <MemberRow
                key={member.userId}
                member={member}
                canChangeRole={canChangeRole}
                canDisable={canDisable}
                busy={actions.changeRole.isPending || actions.setActive.isPending}
                onChangeRole={(role) => actions.changeRole.mutate({ userId: member.userId, role })}
                onSetActive={(active) => actions.setActive.mutate({ userId: member.userId, active })}
              />
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function InviteCard({
  pending,
  onInvite,
}: {
  pending: boolean;
  onInvite: (input: { fullName: string; email: string; role: StoreTeamRole }) => Promise<InviteStoreTeamMemberResult | null>;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<StoreTeamRole>("atendente");
  const [result, setResult] = useState<InviteStoreTeamMemberResult | null>(null);
  const [copied, setCopied] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const invited = await onInvite({ fullName: fullName.trim(), email: email.trim(), role });
    if (!invited) return;
    setResult(invited);
    setCopied(false);
    setFullName("");
    setEmail("");
    if (!invited.created) {
      toast.success(
        invited.previousRole
          ? "Membro já tinha conta: papel atualizado nesta loja."
          : "Membro vinculado a esta loja.",
      );
    }
  };

  const copyPassword = async () => {
    if (!result?.temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(result.temporaryPassword);
      setCopied(true);
      toast.success("Senha temporária copiada.");
    } catch {
      toast.error("Não foi possível copiar. Anote a senha exibida.");
    }
  };

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MailPlus className="size-5 text-brand" /> Convidar membro
        </CardTitle>
        <CardDescription>
          Se a pessoa já tiver conta na Comandiva, ela é vinculada a esta loja. Se não tiver, uma conta é
          criada com senha temporária.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={(event) => void submit(event)} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="team-name">Nome completo</Label>
            <Input id="team-name" value={fullName} onChange={(event) => setFullName(event.target.value)} required minLength={3} maxLength={100} placeholder="Nome da pessoa" autoComplete="off" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="team-email">E-mail</Label>
            <Input id="team-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={160} placeholder="pessoa@email.com" autoComplete="off" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="team-role">Papel</Label>
            <select
              id="team-role"
              value={role}
              onChange={(event) => setRole(event.target.value as StoreTeamRole)}
              className="h-10 w-full cursor-pointer rounded-md border border-input bg-background px-3 text-sm font-semibold outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
            >
              {TEAM_ROLES.map((item) => (
                <option key={item} value={item}>{TEAM_ROLE_LABEL[item]}</option>
              ))}
            </select>
          </div>
          <Button type="submit" loading={pending} disabled={pending}>
            Convidar
          </Button>
        </form>

        {result?.created && result.temporaryPassword ? (
          <Alert className="border-warning/40 bg-warning-soft/30">
            <ShieldAlert className="size-4 text-warning" />
            <AlertTitle>Conta criada — anote a senha temporária agora</AlertTitle>
            <AlertDescription className="mt-2 space-y-2">
              <p>
                <strong>{result.email}</strong> · papel {TEAM_ROLE_LABEL[result.role]}. Esta senha aparece
                só desta vez; passe para a pessoa por um canal seguro.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <code className="rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm font-bold tracking-wide">
                  {result.temporaryPassword}
                </code>
                <Button type="button" size="sm" variant="outline" onClick={() => void copyPassword()}>
                  {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                  {copied ? "Copiada" : "Copiar senha"}
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  );
}

function MemberRow({
  member,
  canChangeRole,
  canDisable,
  busy,
  onChangeRole,
  onSetActive,
}: {
  member: StoreTeamMember;
  canChangeRole: boolean;
  canDisable: boolean;
  busy: boolean;
  onChangeRole: (role: StoreTeamRole) => void;
  onSetActive: (active: boolean) => void;
}) {
  const [confirmingDisable, setConfirmingDisable] = useState(false);
  const initials = (member.fullName ?? member.email ?? "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-3 transition hover:border-brand/25 sm:p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-black text-brand" aria-hidden="true">
        {initials || "?"}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          <span className="truncate">{member.fullName ?? "Sem nome"}</span>
          {member.isSelf ? <Badge variant="secondary">Você</Badge> : null}
          {member.isActive ? null : <Badge variant="outline">Acesso desativado</Badge>}
        </p>
        <p className="truncate text-xs text-muted-foreground">{member.email ?? "E-mail não disponível"}</p>
      </div>

      {canChangeRole && !member.isSelf ? (
        <select
          aria-label={`Papel de ${member.fullName ?? "membro"}`}
          value={member.role}
          disabled={busy}
          onChange={(event) => onChangeRole(event.target.value as StoreTeamRole)}
          className="h-9 cursor-pointer rounded-md border border-input bg-background px-2 text-sm font-semibold outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 disabled:opacity-60"
        >
          {TEAM_ROLES.map((item) => (
            <option key={item} value={item}>{TEAM_ROLE_LABEL[item]}</option>
          ))}
        </select>
      ) : (
        <Badge variant={member.role === "proprietario" ? "default" : "secondary"}>
          {TEAM_ROLE_LABEL[member.role]}
        </Badge>
      )}

      {canDisable && !member.isSelf ? (
        confirmingDisable && member.isActive ? (
          <span className="flex items-center gap-1.5">
            <Button size="sm" variant="destructive" disabled={busy} onClick={() => { setConfirmingDisable(false); onSetActive(false); }}>
              Confirmar
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirmingDisable(false)}>
              Voltar
            </Button>
          </span>
        ) : (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => (member.isActive ? setConfirmingDisable(true) : onSetActive(true))}
          >
            {member.isActive ? "Desativar acesso" : "Reativar acesso"}
          </Button>
        )
      ) : null}
    </div>
  );
}
