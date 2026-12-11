/**
 * ProductSheet — casca mobile (bottom sheet) do configurador de produto.
 *
 * Arquivo separado de propósito (Ciclo 2 · P2): a rota da vitrine importa
 * este módulo via React.lazy somente quando um produto é aberto num
 * dispositivo móvel — o Sheet (e suas dependências Radix) fica fora do
 * chunk inicial da rota e nunca é baixado no desktop.
 */
import type { ReactNode } from "react";

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export function ProductSheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="bottom"
        className="flex h-[min(92dvh,52rem)] max-h-[calc(100dvh-env(safe-area-inset-top))] flex-col gap-0 rounded-t-2xl px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <SheetHeader className="px-0">
          <SheetTitle className="sr-only">Detalhes do item</SheetTitle>
        </SheetHeader>
        {children}
      </SheetContent>
    </Sheet>
  );
}
