/**
 * Lote F2 — conclusão de entrega com prova por PIN.
 *
 * A loja decide se exige o PIN (configuração por loja). O cliente vê o
 * código de 6 dígitos na tela pública de acompanhamento do pedido e o
 * informa ao entregador. O servidor valida (janela de 5 tentativas /
 * 10 min); entrada malformada não consome tentativa.
 *
 * Escape registrado: quando o PIN falha (cliente sem o código, ausente,
 * sem sinal), o entregador pode concluir registrando o MOTIVO — a loja
 * vê no detalhe do pedido se a entrega fechou com PIN ou com escape.
 */
import { useState } from "react";
import { CheckCircle2, KeyRound, ShieldAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import {
  useCompleteDeliveryWithPin,
  useCompleteDeliveryWithProofEscape,
} from "@/store/couriers/hooks/useCouriers";
import type { DeliveryProofEscapeReason } from "@/store/couriers/courier.types";

export const PROOF_ESCAPE_REASON_LABEL: Record<DeliveryProofEscapeReason, string> = {
  cliente_sem_codigo: "Cliente não sabe o código",
  cliente_ausente: "Cliente não está no local",
  sem_sinal: "Sem sinal ou internet no local",
  outro: "Outro motivo",
};

type ProofError = { message: string; attemptsRemaining?: number; retryAfterSeconds?: number };

export function DeliveryProofCompletion({
  deliveryId,
  expectedVersion,
  onCompleted,
}: {
  deliveryId: string;
  expectedVersion: number;
  onCompleted: () => void;
}) {
  const completeWithPin = useCompleteDeliveryWithPin();
  const completeWithEscape = useCompleteDeliveryWithProofEscape();
  const [code, setCode] = useState("");
  const [proofError, setProofError] = useState<ProofError | null>(null);
  const [escapeOpen, setEscapeOpen] = useState(false);
  const [escapeReason, setEscapeReason] = useState<DeliveryProofEscapeReason>("cliente_sem_codigo");
  const [escapeNote, setEscapeNote] = useState("");

  const handlePin = async () => {
    const clean = code.replace(/\D/g, "");
    if (clean.length !== 6) {
      setProofError({ message: "Digite os 6 dígitos que o cliente vê na tela do pedido." });
      return;
    }
    try {
      const result = await completeWithPin.mutateAsync({
        deliveryId,
        expectedVersion,
        idempotencyKey: crypto.randomUUID(),
        proofCode: clean,
      });
      if (result.ok) {
        onCompleted();
        return;
      }
      if (result.error === "PROOF_RATE_LIMITED") {
        setProofError({
          message: "Muitas tentativas erradas. Aguarde a janela de segurança ou conclua com o motivo abaixo.",
          attemptsRemaining: 0,
          retryAfterSeconds: result.retryAfterSeconds,
        });
      } else if (result.error === "PROOF_UNAVAILABLE") {
        setProofError({ message: "O código deste pedido está indisponível. Conclua com o motivo abaixo." });
      } else {
        setProofError({
          message: `Código não confere. ${result.attemptsRemaining != null ? `Tentativas restantes: ${result.attemptsRemaining}.` : ""}`,
          attemptsRemaining: result.attemptsRemaining,
        });
      }
    } catch {
      // Erros de transporte/versão são tratados pelo hook.
    }
  };

  const handleEscape = async () => {
    try {
      await completeWithEscape.mutateAsync({
        deliveryId,
        expectedVersion,
        idempotencyKey: crypto.randomUUID(),
        reasonCode: escapeReason,
        note: escapeNote.trim() || null,
      });
      onCompleted();
    } catch {
      // O hook centraliza a mensagem de erro.
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl border border-brand/25 bg-brand-soft/50 p-3">
        <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
        <div>
          <p className="text-sm font-black">Esta loja pede o código da entrega</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Peça ao cliente o código de 6 dígitos que aparece na tela de acompanhamento do pedido dele.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="proof-code">Código do cliente</Label>
        <Input
          id="proof-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="000000"
          className="h-14 text-center font-mono text-2xl font-black tracking-[.4em]"
          value={code}
          onChange={(event) => {
            setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
            setProofError(null);
          }}
        />
        {proofError ? (
          <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/5 p-3 text-sm font-semibold text-destructive">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /> {proofError.message}
          </p>
        ) : null}
      </div>

      <Button
        className="h-14 w-full bg-success text-base font-black text-success-foreground hover:bg-success/90"
        onClick={handlePin}
        disabled={completeWithPin.isPending || code.replace(/\D/g, "").length !== 6}
      >
        <CheckCircle2 className="mr-2 h-5 w-5" /> Confirmar código e concluir
      </Button>

      {!escapeOpen ? (
        <Button variant="ghost" className="w-full font-bold text-muted-foreground" onClick={() => setEscapeOpen(true)}>
          O cliente não tem o código
        </Button>
      ) : (
        <div className="space-y-3 rounded-2xl border border-warning/40 bg-warning-soft/40 p-3">
          <p className="text-sm font-black">Concluir sem o código</p>
          <p className="text-xs text-muted-foreground">
            A loja verá que esta entrega foi concluída sem o código, com o motivo registrado.
          </p>
          <RadioGroup value={escapeReason} onValueChange={(value) => setEscapeReason(value as DeliveryProofEscapeReason)}>
            {(Object.entries(PROOF_ESCAPE_REASON_LABEL) as [DeliveryProofEscapeReason, string][]).map(([value, label]) => (
              <div key={value} className="flex items-center gap-2 rounded-xl border bg-background p-3">
                <RadioGroupItem value={value} id={`escape-${value}`} />
                <Label htmlFor={`escape-${value}`} className="flex-1 cursor-pointer font-semibold">{label}</Label>
              </div>
            ))}
          </RadioGroup>
          <Textarea maxLength={300} placeholder="Detalhe opcional para a loja" value={escapeNote} onChange={(event) => setEscapeNote(event.target.value)} />
          <Button variant="brand" className="h-12 w-full font-black" onClick={handleEscape} disabled={completeWithEscape.isPending}>
            Concluir registrando o motivo
          </Button>
        </div>
      )}
    </div>
  );
}
