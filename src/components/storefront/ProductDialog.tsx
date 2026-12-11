/**
 * ProductDialog — casca desktop (dialog) do configurador de produto.
 *
 * Arquivo separado de propósito (Ciclo 2 · P2): a rota da vitrine importa
 * este módulo via React.lazy somente quando um produto é aberto num
 * dispositivo não-móvel — o Dialog (e suas dependências Radix) fica fora
 * do chunk inicial da rota e nunca é baixado no celular.
 */
import type { ReactNode } from "react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function ProductDialog({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex h-[min(85dvh,52rem)] max-w-xl flex-col gap-0 overflow-hidden rounded-2xl p-4">
        <DialogHeader className="p-0">
          <DialogTitle className="sr-only">Detalhes do item</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
