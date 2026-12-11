import { cn } from "@/lib/utils";

export type BrandFileTone = "carbon" | "white" | "monochrome";
export type BrandTone = "auto" | BrandFileTone;
export type BrandLockup = "horizontal" | "stacked";
export type BrandSymbolTone = "auto" | "carbon-teal" | "carbon" | "teal" | "white";

const BRAND_NAME = "Comandiva";
// SVGs oficiais (gerados por tools/generate-comandiva-brand.mjs): o lockup
// PNG tem 2072px e era exibido a 32-40px. width/height = viewBox de cada SVG,
// declarados para reservar o espaco e evitar CLS.
const HORIZONTAL_LOGO = "/brand/comandiva-logo-horizontal.svg";
const HORIZONTAL_SIZE = { width: 414, height: 64 } as const;
const STACKED_LOGO = "/brand/comandiva-logo-stacked.svg";
const STACKED_SIZE = { width: 228, height: 115 } as const;
const SYMBOL = "/brand/comandiva-symbol.svg";
const SYMBOL_SIZE = { width: 64, height: 64 } as const;
const WORDMARK = "/brand/comandiva-wordmark.svg";
const WORDMARK_SIZE = { width: 10857, height: 1630 } as const;

function shouldRenderMonochrome(tone: BrandTone | BrandSymbolTone, className?: string) {
  return tone === "white" || tone === "monochrome" || /(?:^|\s)(?:brightness-0|invert)(?:\s|$)/.test(className ?? "");
}

/** Logo oficial da Comandiva. */
export function BrandLogo({
  lockup = "horizontal",
  tone = "auto",
  className,
}: {
  lockup?: BrandLockup;
  tone?: BrandTone;
  className?: string;
}) {
  const monochrome = shouldRenderMonochrome(tone, className);

  return (
    <img
      src={lockup === "stacked" ? STACKED_LOGO : HORIZONTAL_LOGO}
      {...(lockup === "stacked" ? STACKED_SIZE : HORIZONTAL_SIZE)}
      alt={BRAND_NAME}
      data-no-dim
      className={cn(
        "block shrink-0 object-contain",
        lockup === "horizontal" ? "h-10 w-auto" : "h-28 w-auto",
        monochrome && "brightness-0 invert",
        className,
      )}
      draggable={false}
      decoding="async"
    />
  );
}

/** Símbolo oficial isolado da Comandiva para favicons, avatares e espaços compactos. */
export function BrandSymbol({
  tone = "auto",
  className,
}: {
  tone?: BrandSymbolTone;
  className?: string;
}) {
  const monochrome = shouldRenderMonochrome(tone, className);

  return (
    <img
      src={SYMBOL}
      {...SYMBOL_SIZE}
      alt="Símbolo Comandiva"
      data-no-dim
      className={cn("size-11 shrink-0 object-contain", monochrome && "brightness-0 invert", className)}
      draggable={false}
      decoding="async"
    />
  );
}

/** Wordmark oficial para contextos onde o símbolo já aparece separado. */
export function BrandWordmark({ className }: { className?: string }) {
  return (
    <img
      src={WORDMARK}
      {...WORDMARK_SIZE}
      alt={BRAND_NAME}
      data-no-dim
      className={cn("h-8 w-auto shrink-0 object-contain", className)}
      draggable={false}
      decoding="async"
    />
  );
}
