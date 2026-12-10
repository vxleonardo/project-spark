import { createFileRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { BrandLogo, BrandSymbol, BrandWordmark } from "@/components/brand/BrandLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ThemeToggle } from "@/components/ThemeToggle";

export const Route = createFileRoute("/design-system")({
  component: DesignSystemPage,
  head: () => ({
    meta: [
      { title: "Design System | Comandiva" },
      {
        name: "description",
        content:
          "Referência visual da Comandiva: marca, paleta laranja-chama e tinta, tipografia, componentes e aplicações da interface.",
      },
      { property: "og:title", content: "Design System | Comandiva" },
      {
        property: "og:description",
        content: "Referência oficial da identidade visual e dos componentes da Comandiva.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-[#171216]/10 py-12 first:border-t-0">
      <h2 className="font-display text-2xl font-extrabold tracking-[-.03em] text-[#171216] sm:text-3xl">
        {title}
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[#736A64]">{description}</p>
      <div className="mt-8">{children}</div>
    </section>
  );
}

const colors = [
  { name: "Laranja-chama", hex: "#FF4D00", className: "bg-[#FF4D00]", usage: "Cor de marca: CTA, stickers e preenchimentos plenos" },
  { name: "Tinta", hex: "#171216", className: "bg-[#171216]", usage: "Texto, bordas e estrutura" },
  { name: "Off-white", hex: "#FAF8F7", className: "bg-[#FAF8F7]", usage: "Fundos principais" },
  { name: "Branco", hex: "#FFFFFF", className: "bg-white", usage: "Cards e superfícies" },
  { name: "Cinza quente", hex: "#736A64", className: "bg-[#736A64]", usage: "Texto secundário e apoio" },
] as const;

const assets = [
  { label: "Logo horizontal", src: "/brand/comandiva-logo-horizontal.png", dark: false },
  { label: "Logo empilhada", src: "/brand/comandiva-logo-stacked.png", dark: false },
  { label: "Símbolo", src: "/brand/comandiva-symbol.png", dark: false },
  { label: "Wordmark", src: "/brand/comandiva-wordmark.png", dark: false },
  { label: "Logo em fundo tinta", src: "/brand/comandiva-logo-horizontal.png", dark: true },
  { label: "Ícone do app", src: "/brand/comandiva-app-icon.png", dark: false },
] as const;

function DesignSystemPage() {
  return (
    <div className="min-h-dvh bg-[#FAF8F7] text-[#171216]">
      <header className="sticky top-0 z-20 border-b border-[#171216]/10 bg-[#FAF8F7]/90 backdrop-blur-xl">
        <div className="mx-auto flex min-h-[78px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <BrandLogo className="h-11 w-auto" />
          <div className="flex items-center gap-2">
            <Badge variant="brandSoft">Comandiva UI</Badge>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <div className="py-14 sm:py-20">
          <p className="text-xs font-black uppercase tracking-[.22em] text-[#FF4D00]">Comandiva</p>
          <h1 className="mt-4 max-w-4xl font-display text-4xl font-extrabold tracking-[-.05em] text-[#171216] sm:text-6xl">
            Design System e Kit de Marca
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-[#736A64]">
            Fonte visual de verdade da plataforma. Uma cor só cria reconhecimento: o laranja-chama aparece como preenchimento pleno; a tinta estrutura texto e bordas; o off-white mantém o respiro.
          </p>
        </div>

        <Section
          title="Marca"
          description="O símbolo é um C de prato com o ponto do pedido no centro: uma forma só, válida em preto puro e em 16 px. O logo deve manter proporção, transparência e área de respiro; não redesenhar nem aplicar efeitos decorativos."
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {assets.map((asset) => (
              <div
                key={asset.label}
                className={
                  asset.dark
                    ? "overflow-hidden rounded-[24px] border border-[#171216]/10 bg-[#171216] shadow-sm"
                    : "overflow-hidden rounded-[24px] border border-[#171216]/10 bg-white shadow-sm"
                }
              >
                <div className="flex h-40 items-center justify-center p-7">
                  {asset.dark ? (
                    <BrandLogo tone="white" className="h-12 w-auto max-w-full" />
                  ) : (
                    <img src={asset.src} alt={asset.label} data-no-dim className="max-h-24 max-w-full object-contain" />
                  )}
                </div>
                <div className={asset.dark ? "border-t border-white/10 px-4 py-3 text-white" : "border-t border-[#171216]/10 px-4 py-3"}>
                  <p className="text-sm font-bold">{asset.label}</p>
                  <code className={asset.dark ? "mt-1 block truncate text-xs text-white/55" : "mt-1 block truncate text-xs text-[#8A8078]"}>
                    {asset.src}
                  </code>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="flex min-h-32 items-center justify-center rounded-[24px] border border-[#171216]/10 bg-white">
              <BrandSymbol className="size-20" />
            </div>
            <div className="flex min-h-32 items-center justify-center rounded-[24px] bg-[#171216]">
              <BrandSymbol tone="white" className="size-20" />
            </div>
            <div className="flex min-h-32 items-center justify-center rounded-[24px] border border-[#171216]/10 bg-white px-6">
              <BrandWordmark className="h-10 max-w-full" />
            </div>
          </div>
        </Section>

        <Section
          title="Paleta"
          description="A cor da marca não substitui estados semânticos. Verde continua significando sucesso; vermelho continua reservado a erro ou ação destrutiva."
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {colors.map((color) => (
              <div key={color.name} className="overflow-hidden rounded-[22px] border border-[#171216]/10 bg-white shadow-sm">
                <div className={`h-24 ${color.className}`} />
                <div className="p-4">
                  <p className="font-extrabold text-[#171216]">{color.name}</p>
                  <code className="mt-1 block text-xs font-bold text-[#171216]">{color.hex}</code>
                  <p className="mt-2 text-xs leading-5 text-[#736A64]">{color.usage}</p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section
          title="Tipografia"
          description="Inter é a voz da plataforma inteira — títulos e operação. Barlow Condensed aparece só nas manchetes-pôster da landing."
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-[26px] border border-[#171216]/10 bg-white p-7 shadow-sm">
              <p className="text-xs font-black uppercase tracking-[.18em] text-[#FF4D00]">Barlow Condensed</p>
              <p className="mt-4 font-condensed text-6xl font-extrabold uppercase leading-[.9] text-[#171216]">Aa</p>
              <p className="mt-4 font-condensed text-3xl font-bold uppercase text-[#171216]">Operação que flui melhor.</p>
              <p className="mt-2 text-sm text-[#736A64]">Manchetes da landing e pôsteres institucionais.</p>
            </div>
            <div className="rounded-[26px] border border-[#171216]/10 bg-white p-7 shadow-sm">
              <p className="text-xs font-black uppercase tracking-[.18em] text-[#FF4D00]">Inter</p>
              <p className="mt-4 text-5xl font-bold tracking-tight text-[#171216]">Aa</p>
              <p className="mt-4 text-2xl font-semibold text-[#171216]">Pedidos, cozinha e entregas.</p>
              <p className="mt-2 text-sm text-[#736A64]">Títulos, interface, labels, formulários, dados e conteúdo operacional.</p>
            </div>
          </div>
        </Section>

        <Section
          title="Componentes"
          description="Componentes compartilhados seguem superfícies claras, bordas tinta de 1px, cantos amplos e laranja-chama para a ação primária."
        >
          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Ações</CardTitle>
                <CardDescription>Hierarquia recomendada de botões.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-3">
                <Button>Continuar</Button>
                <Button variant="brand">Abrir painel</Button>
                <Button variant="outline">Cancelar</Button>
                <Button variant="ghost">Ver detalhes</Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Estados</CardTitle>
                <CardDescription>Marca e feedback não devem disputar significado.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Badge variant="brandSoft">Novo</Badge>
                <Badge variant="success">Entregue</Badge>
                <Badge variant="warning">Em preparo</Badge>
                <Badge variant="danger">Cancelado</Badge>
                <Badge variant="info">Informação</Badge>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Formulário</CardTitle>
                <CardDescription>Campos claros e foco visível.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="ds-name">Nome da loja</Label>
                  <Input id="ds-name" placeholder="Cantina do Cheff" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ds-notes">Observações</Label>
                  <Textarea id="ds-notes" placeholder="Informações importantes para a operação" />
                </div>
                <div className="flex items-center justify-between rounded-xl border border-border bg-card p-4">
                  <div>
                    <p className="text-sm font-semibold">Loja aberta</p>
                    <p className="text-xs text-muted-foreground">Permitir novos pedidos.</p>
                  </div>
                  <Switch defaultChecked />
                </div>
              </CardContent>
            </Card>

            <div className="overflow-hidden rounded-[28px] border border-[#171216]/10 bg-white shadow-sm">
              <img
                src="/brand/comandiva-dashboard-preview.webp"
                alt="Referência visual do dashboard Comandiva"
                className="aspect-[16/10] w-full object-cover object-top"
              />
              <div className="p-5">
                <p className="font-extrabold text-[#171216]">Aplicação</p>
                <p className="mt-1 text-sm leading-6 text-[#736A64]">
                  Cards brancos, navegação em tinta, conteúdo respirado e CTA laranja-chama compõem o padrão operacional.
                </p>
              </div>
            </div>
          </div>
        </Section>
      </main>
    </div>
  );
}
