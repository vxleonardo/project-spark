import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Bike,
  Check,
  ClipboardList,
  Store,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

import { BrandLogo, BrandSymbol } from "@/components/brand/BrandLogo";
import { Reveal } from "@/components/motion/Reveal";
import { ThemeToggle } from "@/components/ThemeToggle";
import { formatBrlCents, PricingSection } from "@/components/marketing/PricingSection";
import { ProductMock } from "@/components/marketing/ProductMock";
import {
  getLandingData,
  type PublicPlan,
  type PublicUsageBilling,
} from "@/lib/marketing.functions";
import { PUBLIC_PAGE_CACHE_CONTROL } from "@/lib/public-page-cache";
import { OG_IMAGE_PATH, PUBLIC_SITE_ORIGIN, absoluteUrl } from "@/lib/site.functions";

const description =
  "Venda pelo seu cardápio e organize pedidos, cozinha, entregas e clientes em um só lugar com a Comandiva.";

export const Route = createFileRoute("/")({
  // Página pública anônima: cache de borda curto (mesma janela da API
  // pública de produto) em vez do no-cache global do runtime — o TTFB do
  // SSR deixava de ser pago a cada visita. Ver @/lib/public-page-cache.
  headers: () => ({ "Cache-Control": PUBLIC_PAGE_CACHE_CONTROL }),
  loader: () => getLandingData(),
  component: Home,
  // Estados próprios da rota (E-03): a espera tem skeleton com a marca e
  // uma falha do loader degrada para a landing sem números — o hero
  // nunca é substituído pela tela global de erro.
  pendingComponent: LandingPending,
  pendingMs: 200,
  pendingMinMs: 400,
  errorComponent: LandingError,
  head: () => ({
    meta: [
      { title: "Comandiva — cardápio, pedidos, cozinha e entregas em um só lugar" },
      { name: "description", content: description },
      {
        property: "og:title",
        content: "Comandiva — cardápio, pedidos, cozinha e entregas em um só lugar",
      },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      // Absoluta: redes sociais ignoram og:image relativo (a meta desta
      // rota sobrescreve a absoluta do root — defeito provado no HTML ao
      // vivo). A origem vem da fonte única de domínio do site.
      { property: "og:image", content: absoluteUrl(PUBLIC_SITE_ORIGIN, OG_IMAGE_PATH) },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "twitter:title",
        content: "Comandiva — cardápio, pedidos, cozinha e entregas em um só lugar",
      },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: absoluteUrl(PUBLIC_SITE_ORIGIN, OG_IMAGE_PATH) },
      { name: "robots", content: "index,follow" },
    ],
  }),
});

/*
 * Landing — sistema visual (Lote K, referência UGLYCASH calibrada pelo dono
 * e dissecada em research_notes/dissecando-uglycash-20261210-2256):
 * fundo cinza claríssimo, tinta quase-preta, UMA cor saturada (laranja-chama)
 * só como preenchimento pleno de CTA, sticker e card. Sem sombras: quem
 * estrutura é a borda preta de 1px. Manchetes em Barlow Condensed pesada;
 * corpo em Inter. Um único CTA em toda a página: "Criar meu cardápio grátis".
 */

const ctaClass =
  "icon-nudge inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-foreground bg-brand px-6 text-sm font-extrabold text-brand-foreground transition hover:bg-brand-strong";

type Step = { number: string; title: string; text: string };

const steps: Step[] = [
  {
    number: "01",
    title: "Peça",
    text: "Seu cliente pede pelo seu cardápio — link e QR na mesa, sem baixar aplicativo e sem marketplace no meio.",
  },
  {
    number: "02",
    title: "Prepare",
    text: "O pedido cai organizado no painel e a cozinha acompanha cada etapa, sem papel e sem recado perdido.",
  },
  {
    number: "03",
    title: "Entregue",
    text: "Seus entregadores recebem a entrega pelo sistema e o status volta para a loja e para o cliente.",
  },
];

type Capability = { icon: LucideIcon; title: string; text: string; filled?: boolean };

const capabilities: Capability[] = [
  {
    icon: Store,
    title: "Cardápio digital próprio",
    text: "Categorias, produtos, preços, variações e adicionais no seu link de pedidos — a venda é da sua loja, não do marketplace.",
    filled: true,
  },
  {
    icon: ClipboardList,
    title: "Pedidos e cozinha",
    text: "O que entrou, o que está em produção e o que já ficou pronto em um fluxo único, visível para a equipe inteira.",
  },
  {
    icon: Bike,
    title: "Entregadores da loja",
    text: "Cadastre sua equipe de entrega e conecte o andamento de cada pedido à operação, com ganhos por diária, por entrega ou salário.",
  },
  {
    icon: TrendingUp,
    title: "Clientes e resultados",
    text: "Quem compra, quem volta e quem ficou inativo — o histórico dos pedidos vira informação para vender de novo.",
  },
];

/*
 * Claims comerciais derivados da config real de billing por uso
 * (admin → private.usage_billing_config, via RPC pública do lote 0291).
 * Nenhum número comercial é escrito à mão aqui: sem config carregada,
 * os textos caem para genéricos verdadeiros (o modelo nunca cobra
 * percentual sobre a venda — isso é estrutural, não um número).
 */
type BillingClaims = {
  sticker: string;
  free: string;
  price: string;
  objectionAnswer: string;
};

function billingClaims(billing: PublicUsageBilling | null): BillingClaims {
  if (billing?.enabled) {
    const price = formatBrlCents(billing.pricePerOrderCents, billing.currency);
    return {
      sticker: `Grátis até ${billing.freeOrdersPerMonth} pedidos/mês`,
      free: `Grátis até ${billing.freeOrdersPerMonth} pedidos concluídos por mês`,
      price: `Depois, ${price} por pedido excedente — sem % sobre as suas vendas`,
      objectionAnswer: `Não cobramos percentual sobre a sua venda. Você tem ${billing.freeOrdersPerMonth} pedidos concluídos grátis por mês; acima disso, a cobrança é de ${price} por pedido excedente — valor conhecido antes, nunca uma fatia surpresa do faturamento.`,
    };
  }
  return {
    sticker: "Sem % sobre suas vendas",
    free: "Comece grátis, sem cartão",
    price: "Cobrança por pedido, sem % sobre as suas vendas",
    objectionAnswer:
      "Não cobramos percentual sobre a sua venda. A cobrança é por pedido, com o valor conhecido antes — nunca uma fatia surpresa do faturamento.",
  };
}

function buildObjections(claims: BillingClaims) {
  return [
    {
      question: "Vocês ficam com % do meu pedido?",
      answer: claims.objectionAnswer,
    },
  {
    question: "Preciso entender de tecnologia?",
    answer:
      "Não. A Comandiva é pensada para quem administra a loja: termos técnicos e infraestrutura ficam fora do caminho da operação do dia a dia.",
  },
  {
    question: "Posso usar meus próprios entregadores?",
    answer:
      "Sim. Você cadastra sua equipe de entrega e acompanha cada pedido dentro do mesmo sistema, sem depender da frota de um marketplace.",
  },
    {
      question: "O WhatsApp automático já está liberado?",
      answer:
        "Ainda não como recurso geral: a automação de WhatsApp está em homologação e só é anunciada como disponível depois da validação operacional.",
    },
  ] as const;
}

const faqs = [
  {
    question: "Posso começar sem pagar?",
    answer:
      "Sim. A Comandiva possui plano gratuito com limites próprios. Você pode criar a loja e começar sem contratar um plano pago imediatamente.",
  },
  {
    question: "Como funcionam os planos?",
    answer:
      "Cada plano define limites de pedidos, equipe, entregadores e recursos. Os valores e limites exibidos nesta página vêm do catálogo comercial atual da Comandiva.",
  },
  {
    question: "O que já está disponível hoje?",
    answer:
      "A base atual inclui cardápio, pedidos, cozinha, operação com entregadores, relatórios, planos e recursos de clientes. Recursos futuros aparecem separados por status, nunca como se já estivessem disponíveis.",
  },
  {
    question: "Para quais lojas a Comandiva serve?",
    answer:
      "Restaurantes, pizzarias, lanchonetes, bares, mercados e conveniências — qualquer operação que venda por cardápio e precise organizar pedidos e entregas.",
  },
] as const;

const navItems = [
  ["#como-funciona", "Como funciona"],
  ["#recursos", "Recursos"],
  ["#planos", "Planos"],
  ["#duvidas", "Dúvidas"],
] as const;

function Home() {
  const data = Route.useLoaderData();
  return <LandingContent plans={data.plans} usageBilling={data.usageBilling} />;
}

function LandingPending() {
  return (
    <div className="min-h-dvh bg-background text-foreground" aria-busy="true">
      <header className="fixed inset-x-0 top-3 z-50 px-3 sm:top-4 sm:px-6">
        <div className="mx-auto flex max-w-[1240px] items-center rounded-full border border-foreground bg-card/92 py-2.5 pl-5 pr-2.5 backdrop-blur-xl">
          <BrandLogo lockup="horizontal" className="h-8 w-auto dark:brightness-0 dark:invert" />
        </div>
      </header>
      <main className="px-4 pb-24 pt-32 sm:px-6 sm:pt-40 lg:px-8">
        <div className="mx-auto max-w-[1240px] animate-pulse text-center">
          <div className="mx-auto h-8 w-56 rounded-full bg-foreground/10" />
          <div className="mx-auto mt-10 h-24 max-w-3xl rounded-3xl bg-foreground/10 sm:h-40" />
          <div className="mx-auto mt-10 h-14 w-72 rounded-full bg-brand/30" />
          <div className="mx-auto mt-16 h-64 max-w-3xl rounded-[2rem] bg-foreground/8 sm:mt-20" />
          <p className="mt-10 text-sm font-semibold text-foreground/50">Carregando a Comandiva…</p>
        </div>
      </main>
    </div>
  );
}

function LandingError() {
  // Falha parcial (planos/config): a landing inteira continua de pé,
  // só sem os números ao vivo — o hero nunca vira tela de erro.
  return <LandingContent plans={[]} usageBilling={null} />;
}

function LandingContent({
  plans,
  usageBilling,
}: {
  plans: PublicPlan[];
  usageBilling: PublicUsageBilling | null;
}) {
  const claims = billingClaims(usageBilling);
  const objections = buildObjections(claims);

  return (
    <div className="min-h-dvh bg-background text-foreground selection:bg-brand/25">
      {/* Header-pílula flutuante: logo, âncoras e UM CTA. Sem menu. */}
      <header className="fixed inset-x-0 top-3 z-50 px-3 sm:top-4 sm:px-6">
        <div className="mx-auto flex max-w-[1240px] items-center gap-3 rounded-full border border-foreground bg-card/92 py-2.5 pl-5 pr-2.5 backdrop-blur-xl">
          <Link to="/" aria-label="Comandiva — início" className="shrink-0">
            {/* No mobile a pílula usa só o símbolo: símbolo + Entrar + CTA
                compacto cabem sem estourar (a lockup completa media ~190px). */}
            <BrandSymbol className="size-8 sm:hidden" />
            <BrandLogo lockup="horizontal" className="hidden h-8 w-auto dark:brightness-0 dark:invert sm:block" />
          </Link>

          <nav className="mx-auto hidden items-center gap-1 lg:flex" aria-label="Navegação principal">
            {navItems.map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="rounded-full px-3.5 py-2 text-sm font-semibold text-foreground/70 transition hover:bg-surface-muted hover:text-foreground"
              >
                {label}
              </a>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
            <ThemeToggle />
            <Link
              to="/entrar/loja"
              search={{ retorno: undefined }}
              className="inline-flex min-h-10 items-center whitespace-nowrap rounded-full px-2.5 text-sm font-bold text-foreground transition hover:bg-surface-muted sm:px-3.5"
            >
              Entrar
            </Link>
            <Link
              to="/criar-loja"
              className={`${ctaClass} min-h-10 whitespace-nowrap px-3.5 sm:min-h-11 sm:px-5`}
            >
              <span className="sm:hidden">Criar grátis</span>
              <span className="hidden sm:inline">Criar meu cardápio grátis</span>
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero: manchete-pôster, um CTA, o produto real logo abaixo. */}
        {/* overflow-x-clip aqui é a trava da SEÇÃO: os círculos decorativos
            absolutos de #produto::before/::after (taste-skill-polish.css,
            right:-8rem) são o elemento que estourava a largura da página;
            recortados na caixa da seção, o desenho visível não muda. */}
        <section id="produto" className="relative overflow-x-clip px-4 pb-24 pt-32 sm:px-6 sm:pt-40 lg:px-8">
          <div className="mx-auto max-w-[1240px] text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-foreground bg-card px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-foreground">
              <Store className="size-3.5" /> Cardápio digital próprio
            </span>

            <h1 className="mx-auto mt-8 max-w-5xl font-condensed text-[clamp(3.4rem,10vw,7.75rem)] font-extrabold uppercase leading-[0.9] tracking-[-0.01em] text-foreground">
              Seu cardápio
              <br />
              não vende
              <br />
              por você.
            </h1>

            <div className="mt-10 flex flex-col items-center gap-4">
              <Link to="/criar-loja" className={`${ctaClass} min-h-14 px-8 text-base`}>
                Criar meu cardápio grátis <ArrowRight className="size-4" />
              </Link>
              <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm font-medium text-foreground/60">
                {/* nowrap por item + shrink-0 no ícone: a quebra de linha só
                    acontece ENTRE os itens — sem isso, o texto quebra dentro
                    do item e o check flutua no meio das duas linhas,
                    desalinhado da primeira (micro-polish L2 do Ciclo 2). */}
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Check className="size-4 shrink-0 text-foreground" /> {claims.free}
                </span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Check className="size-4 shrink-0 text-foreground" /> {claims.price}
                </span>
              </p>
            </div>

            {/* O produto real, centralizado — com os stickers que carregam os números. */}
            <div className="relative mx-auto mt-16 max-w-3xl sm:mt-20">
              <div
                className="absolute -top-5 left-2 z-10 -rotate-6 rounded-xl border border-foreground bg-brand px-3.5 py-2 font-condensed text-lg font-bold uppercase leading-none tracking-wide text-brand-foreground sm:left-0 sm:text-xl lg:-left-6"
                aria-hidden="true"
              >
                {claims.sticker}
              </div>
              <div
                className="absolute -bottom-4 right-2 z-10 rotate-3 rounded-xl border border-foreground bg-card px-3.5 py-2 font-condensed text-lg font-bold uppercase leading-none tracking-wide text-foreground sm:-right-4 sm:text-xl"
                aria-hidden="true"
              >
                Comece grátis
              </div>
              <div className="px-1 pb-10 pt-2 sm:px-4">
                <ProductMock />
              </div>
            </div>

            <Reveal as="p" className="mx-auto mt-16 max-w-3xl font-condensed text-3xl font-bold leading-[1.02] tracking-[-0.01em] text-foreground sm:mt-24 sm:text-5xl">
              A Comandiva transforma visita em pedido: seu cardápio vendendo, sua cozinha e suas
              entregas no mesmo lugar.
            </Reveal>
          </div>
        </section>

        {/* Como funciona — 3 cards, verbo curto, uma frase. */}
        <section id="como-funciona" className="px-4 py-24 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1240px]">
            <Reveal as="h2" className="font-condensed text-5xl font-extrabold uppercase leading-[0.92] tracking-[-0.01em] sm:text-6xl">
              Como funciona
            </Reveal>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {steps.map((step, index) => (
                <Reveal as="article"
                  delay={index * 90}
                  key={step.number}
                  className="rounded-[1.75rem] border border-foreground bg-card p-7"
                >
                  <span className="font-condensed text-base font-bold tracking-[0.2em] text-foreground/45">
                    {step.number}
                  </span>
                  <h3 className="mt-6 font-condensed text-4xl font-extrabold uppercase leading-[0.95]">
                    {step.title}
                  </h3>
                  <p className="mt-3 text-[15px] leading-6 text-foreground/65">{step.text}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Capacidades — grade 2×2, um card na cor plena da marca. */}
        <section id="recursos" className="px-4 py-24 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1240px]">
            <Reveal as="h2" className="max-w-3xl font-condensed text-5xl font-extrabold uppercase leading-[0.92] tracking-[-0.01em] sm:text-6xl">
              Tudo da operação, sem ferramenta sobrando
            </Reveal>
            <div className="mt-10 grid gap-4 md:grid-cols-2">
              {capabilities.map((item, index) => {
                const Icon = item.icon;
                return (
                  <Reveal as="article"
                    delay={index * 90}
                    key={item.title}
                    data-filled={item.filled || undefined}
                    className={
                      item.filled
                        ? "rounded-[1.75rem] border border-foreground bg-brand p-7 text-brand-foreground sm:p-8"
                        : "rounded-[1.75rem] border border-foreground bg-card p-7 sm:p-8"
                    }
                  >
                    <div
                      className={
                        item.filled
                          ? "flex size-12 items-center justify-center rounded-2xl border border-foreground bg-card text-foreground"
                          : "flex size-12 items-center justify-center rounded-2xl border border-foreground bg-surface-muted text-foreground"
                      }
                    >
                      <Icon className="size-5" />
                    </div>
                    <h3 className="mt-6 font-condensed text-3xl font-extrabold uppercase leading-[0.95] sm:text-4xl">
                      {item.title}
                    </h3>
                    <p
                      className={
                        item.filled
                          ? "mt-3 max-w-md text-[15px] leading-6 text-brand-foreground/75"
                          : "mt-3 max-w-md text-[15px] leading-6 text-foreground/65"
                      }
                    >
                      {item.text}
                    </p>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        <PricingSection plans={plans} usageBilling={usageBilling} />

        {/* Objeções como manchetes: a pergunta do lojista é o título. */}
        <section className="px-4 py-24 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1240px]">
            <h2 className="max-w-3xl font-condensed text-5xl font-extrabold uppercase leading-[0.92] tracking-[-0.01em] sm:text-6xl">
              Perguntas de quem tem restaurante
            </h2>
            <div className="mt-10 grid gap-4 md:grid-cols-2">
              {objections.map((item, index) => (
                <Reveal as="article"
                  delay={index * 90}
                  key={item.question}
                  className="rounded-[1.75rem] border border-foreground bg-card p-7 sm:p-8"
                >
                  <h3 className="font-condensed text-3xl font-bold leading-[1.0] sm:text-4xl">
                    {item.question}
                  </h3>
                  <p className="mt-3 text-[15px] leading-6 text-foreground/65">{item.answer}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ enxuto — conteúdo honesto, inclusive o que ainda está em homologação. */}
        <section id="duvidas" className="px-4 py-24 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl">
            <h2 className="text-center font-condensed text-5xl font-extrabold uppercase leading-[0.92] tracking-[-0.01em] sm:text-6xl">
              Dúvidas frequentes
            </h2>
            <div className="mt-10 divide-y divide-foreground/12 overflow-hidden rounded-[1.75rem] border border-foreground bg-card">
              {faqs.map((faq) => (
                <details key={faq.question} className="group px-6 py-1">
                  <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-base font-bold text-foreground marker:hidden sm:text-lg">
                    {faq.question}
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-foreground text-lg font-bold transition group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="max-w-2xl pb-5 pr-10 text-sm leading-6 text-foreground/65">
                    {faq.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Pôster final: afirmação gigante + o mesmo CTA. */}
        <section className="px-4 pb-24 pt-4 sm:px-6 lg:px-8">
          <Reveal className="mx-auto max-w-[1240px] text-center">
            <h2 className="mx-auto max-w-5xl font-condensed text-[clamp(2.8rem,8vw,6rem)] font-extrabold uppercase leading-[0.92] tracking-[-0.01em]">
              Seu cardápio. Suas vendas. Suas regras.
            </h2>
            <div className="mt-10">
              <Link to="/criar-loja" className={`${ctaClass} min-h-14 px-8 text-base`}>
                Criar meu cardápio grátis <ArrowRight className="size-4" />
              </Link>
            </div>
            <p className="mt-4 text-sm text-foreground/65">Sem compromisso no plano gratuito.</p>
          </Reveal>
        </section>
      </main>

      {/* Rodapé-outdoor: card tinta com o logotipo em largura total. */}
      <footer className="px-3 pb-3 sm:px-6 sm:pb-6 lg:px-8">
        <div className="mx-auto max-w-[1240px] rounded-[2.5rem] border border-foreground bg-carbon px-6 pb-8 pt-10 text-carbon-foreground sm:px-10">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <BrandLogo lockup="horizontal" tone="white" className="h-9 w-auto" />
              <p className="mt-4 max-w-sm text-sm leading-6 text-carbon-foreground/60">
                Cardápio, pedidos, cozinha, entregas e clientes em um só lugar.
              </p>
            </div>
            <nav className="flex flex-wrap gap-x-6 gap-y-3 text-base font-semibold" aria-label="Rodapé">
              <a href="#como-funciona" className="hover:text-carbon-foreground/70">Como funciona</a>
              <a href="#recursos" className="hover:text-carbon-foreground/70">Recursos</a>
              <a href="#planos" className="hover:text-carbon-foreground/70">Planos</a>
              <a href="#duvidas" className="hover:text-carbon-foreground/70">Dúvidas</a>
              <Link to="/entrar/loja" search={{ retorno: undefined }} className="hover:text-carbon-foreground/70">
                Entrar
              </Link>
            </nav>
          </div>
          <img
            src="/brand/comandiva-wordmark-white.svg"
            alt="Comandiva"
            width={10857}
            height={1630}
            className="mt-12 h-auto w-full"
            draggable={false}
            decoding="async"
          />
          <p className="mt-8 text-xs text-carbon-foreground/60">
            © {new Date().getFullYear()} Comandiva. Feito para restaurantes e comércio local.
          </p>
        </div>
      </footer>
    </div>
  );
}
