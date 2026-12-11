import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  CircleEllipsis,
  Coffee,
  IceCreamCone,
  Mail,
  MapPin,
  Package,
  Phone,
  Pizza,
  Sandwich,
  ShoppingBasket,
  Store,
  UserRound,
  UtensilsCrossed,
  Wine,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { validatePassword } from "@/auth/passwordPolicy";
import { useAuth } from "@/auth/useAuth";
import { AuthAlert } from "@/components/auth/AuthAlert";
import { PasswordField } from "@/components/auth/PasswordField";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { checkStoreSlug, createStoreAccount } from "@/lib/store-onboarding.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/criar-loja")({
  head: () => ({
    meta: [
      { title: "Criar minha loja na Comandiva | Cardápio digital com entrega" },
      {
        name: "description",
        content: "Crie sua loja na Comandiva em minutos e continue para o plano que você escolheu.",
      },
      {
        property: "og:title",
        content: "Criar minha loja na Comandiva | Cardápio digital com entrega",
      },
      {
        property: "og:description",
        content: "Crie sua loja na Comandiva em minutos e continue para o plano que você escolheu.",
      },
      {
        name: "twitter:title",
        content: "Criar minha loja na Comandiva | Cardápio digital com entrega",
      },
      {
        name: "twitter:description",
        content: "Crie sua loja na Comandiva em minutos e continue para o plano que você escolheu.",
      },
      { name: "robots", content: "index,follow" },
    ],
  }),
  component: CreateStorePage,
});

type PlanCode = "gratis" | "essencial" | "profissional" | "avancado";
type Interval = "monthly" | "annual";
type StoreProfileCode =
  | "pizzaria"
  | "hamburgueria"
  | "acai"
  | "sorveteria"
  | "restaurante"
  | "lanchonete"
  | "pastelaria"
  | "adega"
  | "mercado"
  | "outros";

type StoreProfile = {
  code: StoreProfileCode;
  name: string;
  hint: string;
  icon: LucideIcon;
};

const STORE_PROFILES: StoreProfile[] = [
  { code: "pizzaria", name: "Pizzaria", hint: "Pizzas, sabores e bordas", icon: Pizza },
  { code: "hamburgueria", name: "Hamburgueria", hint: "Lanches, adicionais e combos", icon: Sandwich },
  { code: "acai", name: "Açaí", hint: "Frutas, cremes e complementos", icon: Store },
  { code: "sorveteria", name: "Sorveteria", hint: "Sabores, coberturas e recipientes", icon: IceCreamCone },
  { code: "restaurante", name: "Restaurante / Marmitaria", hint: "Pratos, marmitas e acompanhamentos", icon: UtensilsCrossed },
  { code: "lanchonete", name: "Lanchonete", hint: "Lanches, porções e bebidas", icon: Coffee },
  { code: "pastelaria", name: "Pastelaria", hint: "Pastéis, sabores e combos", icon: Package },
  { code: "adega", name: "Bebidas / Adega", hint: "Bebidas, volumes, kits e gelo", icon: Wine },
  { code: "mercado", name: "Padaria / Mercado", hint: "Produtos, variações, peso e estoque", icon: ShoppingBasket },
  { code: "outros", name: "Outro", hint: "Meu negócio não está nessa lista", icon: CircleEllipsis },
];

const STEPS = [
  {
    title: "Identidade e tipo da loja",
    description: "Essas escolhas básicas definem a configuração inicial da sua loja e podem ser alteradas depois.",
  },
  {
    title: "Localização e contato",
    description: "Informe onde sua loja atende e qual número será usado para contato operacional.",
  },
  {
    title: "Seu acesso",
    description: "Crie os dados do primeiro responsável pela administração da loja.",
  },
  {
    title: "Revisão",
    description: "Confira as informações antes de criar sua loja.",
  },
] as const;

const BRAZILIAN_UFS: { code: string; name: string }[] = [
  { code: "AC", name: "Acre" },
  { code: "AL", name: "Alagoas" },
  { code: "AP", name: "Amapá" },
  { code: "AM", name: "Amazonas" },
  { code: "BA", name: "Bahia" },
  { code: "CE", name: "Ceará" },
  { code: "DF", name: "Distrito Federal" },
  { code: "ES", name: "Espírito Santo" },
  { code: "GO", name: "Goiás" },
  { code: "MA", name: "Maranhão" },
  { code: "MT", name: "Mato Grosso" },
  { code: "MS", name: "Mato Grosso do Sul" },
  { code: "MG", name: "Minas Gerais" },
  { code: "PA", name: "Pará" },
  { code: "PB", name: "Paraíba" },
  { code: "PR", name: "Paraná" },
  { code: "PE", name: "Pernambuco" },
  { code: "PI", name: "Piauí" },
  { code: "RJ", name: "Rio de Janeiro" },
  { code: "RN", name: "Rio Grande do Norte" },
  { code: "RS", name: "Rio Grande do Sul" },
  { code: "RO", name: "Rondônia" },
  { code: "RR", name: "Roraima" },
  { code: "SC", name: "Santa Catarina" },
  { code: "SP", name: "São Paulo" },
  { code: "SE", name: "Sergipe" },
  { code: "TO", name: "Tocantins" },
];

const STEP_ERROR_KEYS: Record<number, string[]> = {
  0: ["storeName", "slug", "profileCode", "otherBusinessType"],
  1: ["city", "state", "phone"],
  2: ["ownerName", "email", "password"],
};

const PLAN_NAMES: Record<PlanCode, string> = {
  gratis: "Gratuito",
  essencial: "Essencial",
  profissional: "Profissional",
  avancado: "Avançado",
};

function intent() {
  if (typeof window === "undefined") {
    return { plan: "gratis" as PlanCode, interval: "monthly" as Interval };
  }

  const query = new URLSearchParams(window.location.search);
  const rawPlan = query.get("plan");
  const rawInterval = query.get("interval");
  const plan: PlanCode =
    rawPlan && ["gratis", "essencial", "profissional", "avancado"].includes(rawPlan)
      ? (rawPlan as PlanCode)
      : "gratis";

  return {
    plan,
    interval: rawInterval === "annual" ? ("annual" as const) : ("monthly" as const),
  };
}

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

/**
 * Mensagem do endereço a partir do MOTIVO devolvido pela RPC
 * check_public_store_slug (lote 0045): em_uso × reservado × formato têm
 * textos diferentes — chamar tudo de "já está em uso" mentia pro lojista
 * (observação do Lote A1, fechada no L2 do Ciclo 2).
 */
function slugReasonMessage(reason: string | null): string {
  switch (reason) {
    case "em_uso":
      return "Esse endereço já está em uso.";
    case "reservado":
      return "Esse endereço é reservado e não pode ser usado. Escolha outro.";
    case "formato":
      return "O endereço precisa ter de 3 a 60 caracteres.";
    default:
      return "Esse endereço não está disponível.";
  }
}

function FieldError({ value }: { value?: string }) {
  return value ? (
    <p role="alert" className="text-sm font-medium text-danger">
      {value}
    </p>
  ) : null;
}

const inputClass =
  "h-14 rounded-2xl border-input bg-surface text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:border-foreground/45 focus-visible:ring-foreground/12";

function CreateStorePage() {
  const navigate = useNavigate();
  const { signInStore, isAuthenticated, isInitializing, authContext } = useAuth();
  const checkSlug = useServerFn(checkStoreSlug);
  const createStore = useServerFn(createStoreAccount);
  const selected = useMemo(() => intent(), []);

  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slugState, setSlugState] = useState<{ available: boolean; reason: string | null } | null>(null);
  const [slugChecking, setSlugChecking] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    storeName: "",
    slug: "",
    profileCode: "" as StoreProfileCode | "",
    otherBusinessType: "",
    city: "",
    state: "",
    phone: "",
    ownerName: "",
    email: "",
    password: "",
  });

  const effectiveSlug = slugTouched ? form.slug : slugify(form.storeName);
  const paid = selected.plan !== "gratis";
  const selectedProfile = STORE_PROFILES.find((profile) => profile.code === form.profileCode);

  useEffect(() => {
    if (!isInitializing && isAuthenticated && authContext?.store_ids?.length) {
      const target = paid
        ? `/app/loja/plano?purchase=${selected.plan}&interval=${selected.interval}`
        : "/app/loja/plano";
      window.location.replace(target);
    }
  }, [isInitializing, isAuthenticated, authContext, paid, selected.plan, selected.interval]);

  /**
   * Retorna o resultado da conferência ({available, reason}) ou null quando
   * não deu para conferir agora (rede ou backend indisponível). Quem chama
   * decide com o resultado em mãos — nada avança "no escuro", e a mensagem
   * mostrada é a do MOTIVO real, nunca um genérico "já está em uso".
   */
  async function verifySlug(
    value: string,
  ): Promise<{ available: boolean; reason: string | null } | null> {
    const normalized = slugify(value);
    if (normalized.length < 3) {
      const result = { available: false, reason: "formato" as string | null };
      setSlugState(result);
      return result;
    }

    setSlugChecking(true);
    try {
      const result = await checkSlug({ data: { slug: normalized } });
      // "indisponivel" é erro do backend ao conferir, não endereço ocupado:
      // trata como "não deu para conferir" (null), igual à falha de rede.
      if (!result.available && result.reason === "indisponivel") {
        setSlugState(null);
        return null;
      }
      const state = { available: result.available, reason: result.reason };
      setSlugState(state);
      return state;
    } catch {
      setSlugState(null);
      return null;
    } finally {
      setSlugChecking(false);
    }
  }

  function validate(
    target: number,
    slugCheck?: { available: boolean; reason: string | null } | null,
  ) {
    const nextErrors: Record<string, string> = {};

    if (target === 0) {
      if (form.storeName.trim().length < 3) nextErrors.storeName = "Informe o nome da loja.";
      if (effectiveSlug.length < 3) nextErrors.slug = "O endereço precisa ter ao menos 3 caracteres.";
      else if (slugCheck === null)
        nextErrors.slug = "Não conseguimos conferir esse endereço agora. Toque em Continuar para tentar de novo.";
      else if (slugCheck && !slugCheck.available) nextErrors.slug = slugReasonMessage(slugCheck.reason);
      else if (slugCheck === undefined && slugState && !slugState.available)
        nextErrors.slug = slugReasonMessage(slugState.reason);
      if (!form.profileCode) nextErrors.profileCode = "Escolha o tipo da sua loja.";
      if (form.profileCode === "outros" && form.otherBusinessType.trim().length < 2) {
        nextErrors.otherBusinessType = "Informe qual é o seu tipo de negócio.";
      }
    }

    if (target === 1) {
      if (form.city.trim().length < 2) nextErrors.city = "Informe a cidade.";
      if (!BRAZILIAN_UFS.some((uf) => uf.code === form.state)) nextErrors.state = "Escolha o estado (UF).";
      if (form.phone.trim().length < 8) nextErrors.phone = "Informe um WhatsApp válido.";
    }

    if (target === 2) {
      if (form.ownerName.trim().length < 3) nextErrors.ownerName = "Informe o seu nome.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) nextErrors.email = "Informe um e-mail válido.";
      const passwordValidation = validatePassword(form.password);
      if (!passwordValidation.valid) nextErrors.password = passwordValidation.message;
    }

    // Mescla com os erros já mostrados: validar uma etapa não apaga os erros
    // das outras — só substitui os campos desta etapa.
    setErrors((previous) => {
      const merged = { ...previous };
      for (const key of STEP_ERROR_KEYS[target] ?? []) delete merged[key];
      return { ...merged, ...nextErrors };
    });
    return Object.keys(nextErrors).length === 0;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;

    // Confere o endereço de novo, já com o resultado em mãos, antes de validar.
    const slugCheck = await verifySlug(effectiveSlug);
    const results = [validate(0, slugCheck), validate(1), validate(2)];
    if (results.some((ok) => !ok) || !form.profileCode) {
      setError("Revise os campos destacados.");
      return;
    }

    setBusy(true);
    setError(null);

    try {
      await createStore({
        data: {
          storeName: form.storeName,
          slug: slugify(effectiveSlug),
          profileCode: form.profileCode,
          otherBusinessType: form.profileCode === "outros" ? form.otherBusinessType : undefined,
          city: form.city,
          state: form.state.toUpperCase(),
          phone: form.phone,
          ownerName: form.ownerName,
          email: form.email,
          password: form.password,
          planCode: selected.plan,
        },
      });

      await signInStore(form.email, form.password);
      setForm((value) => ({ ...value, password: "" }));

      if (paid) {
        window.location.assign(
          `/app/loja/plano?purchase=${selected.plan}&interval=${selected.interval}`,
        );
        return;
      }

      await navigate({ to: "/app/loja", replace: true });
    } catch (cause) {
      setError(
        cause instanceof Error && cause.message
          ? cause.message
          : "Não foi possível criar a loja agora.",
      );
      setBusy(false);
    }
  }

  const set =
    (
      key:
        | "storeName"
        | "city"
        | "state"
        | "phone"
        | "ownerName"
        | "email"
        | "password"
        | "otherBusinessType",
    ) =>
    (event: React.ChangeEvent<HTMLInputElement>) =>
      setForm((value) => ({
        ...value,
        [key]: key === "state" ? event.target.value.toUpperCase() : event.target.value,
      }));

  async function advance() {
    if (slugChecking) return;
    if (step === 0) {
      // Só avança DEPOIS que a conferência do endereço termina: sem corrida
      // entre "Continuar" e o resultado da disponibilidade.
      const slugCheck = await verifySlug(effectiveSlug);
      if (!validate(0, slugCheck)) return;
    } else if (!validate(step)) {
      return;
    }
    setError(null);
    setStep((value) => Math.min(3, value + 1));
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goBack() {
    setError(null);
    setStep((value) => Math.max(0, value - 1));
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <main className="min-h-dvh bg-[radial-gradient(circle_at_100%_0%,color-mix(in_srgb,var(--brand)_8%,transparent),transparent_24rem),radial-gradient(circle_at_0%_100%,color-mix(in_srgb,var(--foreground)_6%,transparent),transparent_24rem),var(--background)] text-foreground">
      <header className="border-b border-border/80 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-[1040px] items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="Comandiva, voltar ao início">
            <BrandLogo lockup="horizontal" className="h-9 w-auto dark:brightness-0 dark:invert sm:h-10" />
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <Link
              to="/entrar/loja"
              className="hidden text-sm font-bold text-foreground hover:underline sm:inline-flex"
            >
              Já possui conta? Entrar
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1040px] px-4 py-6 sm:px-6 sm:py-10 lg:py-12">
        <Link
          to="/"
          className="mb-5 inline-flex min-h-10 items-center gap-2 text-sm font-bold text-foreground sm:hidden"
        >
          <ArrowLeft className="size-4" /> Voltar ao início
        </Link>

        <section className="rounded-[28px] border border-border bg-card/88 shadow-[0_22px_70px_rgba(23,18,22,.08)] backdrop-blur-sm">
          <div className="border-b border-border p-5 sm:p-7 lg:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-foreground">
                  <CheckCircle2 className="size-5" />
                </div>
                <div>
                  <p className="text-base font-extrabold text-foreground">
                    Plano {PLAN_NAMES[selected.plan]}
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {paid
                      ? `${selected.interval === "annual" ? "Cobrança anual" : "Cobrança mensal"}. Você confirma o pagamento depois do cadastro.`
                      : "Sem cobrança recorrente."}
                  </p>
                </div>
              </div>
              <span className="inline-flex w-fit rounded-full bg-brand-soft px-3 py-1.5 text-xs font-extrabold text-brand-soft-foreground">
                Etapa {step + 1} de 4
              </span>
            </div>

            <div className="mt-6 flex gap-2" aria-label={`Etapa ${step + 1} de 4`}>
              {STEPS.map((item, index) => (
                <span
                  key={item.title}
                  className={cn(
                    "h-1.5 flex-1 rounded-full transition-colors",
                    index <= step ? "bg-brand" : "bg-border",
                  )}
                />
              ))}
            </div>
          </div>

          <form onSubmit={submit}>
            <div className="p-5 pb-32 sm:p-7 lg:p-8">
              <div className="max-w-3xl">
                <h1 className="font-display text-3xl font-extrabold tracking-[-.04em] text-foreground sm:text-4xl">
                  {STEPS[step].title}
                </h1>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
                  {STEPS[step].description}
                </p>
              </div>

              {error ? <div className="mt-6"><AuthAlert message={error} /></div> : null}

              {step === 0 ? (
                <div className="mt-7 space-y-7">
                  <div className="grid gap-5 md:grid-cols-2">
                    <div className="space-y-2.5">
                      <Label htmlFor="storeName" className="font-bold text-foreground">
                        Nome da loja
                      </Label>
                      <div className="relative">
                        <Store className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-foreground" />
                        <Input
                          id="storeName"
                          value={form.storeName}
                          onChange={set("storeName")}
                          disabled={busy}
                          placeholder="Ex.: Pizzaria Bella Napoli"
                          className={cn(inputClass, "pl-12")}
                        />
                      </div>
                      <FieldError value={errors.storeName} />
                    </div>

                    <div className="space-y-2.5">
                      <Label htmlFor="slug" className="font-bold text-foreground">
                        Endereço do cardápio
                      </Label>
                      <div className="flex overflow-hidden rounded-2xl border border-input bg-surface focus-within:border-foreground/45 focus-within:ring-2 focus-within:ring-foreground/12">
                        <span className="flex h-14 items-center border-r border-border bg-surface-muted px-4 text-sm font-extrabold text-foreground">
                          /loja/
                        </span>
                        <Input
                          id="slug"
                          value={effectiveSlug}
                          onChange={(event) => {
                            setSlugTouched(true);
                            setForm((value) => ({ ...value, slug: slugify(event.target.value) }));
                            setSlugState(null);
                          }}
                          onBlur={(event) => void verifySlug(event.target.value)}
                          disabled={busy}
                          placeholder="bella-napoli"
                          className="h-14 rounded-none border-0 bg-card text-base text-foreground shadow-none focus-visible:ring-0"
                        />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Seu link ficará: <strong className="text-foreground">/loja/{effectiveSlug || "sua-loja"}</strong>
                      </p>
                      <FieldError value={errors.slug} />
                      {slugState ? (
                        <p className={cn("text-xs font-semibold", slugState.available ? "text-success" : "text-danger")}>
                          {slugState.available ? "Endereço disponível." : slugReasonMessage(slugState.reason)}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div>
                    <div className="mb-4">
                      <h2 className="text-xl font-extrabold tracking-[-.02em] text-foreground">
                        Qual é o tipo da sua loja?
                      </h2>
                      <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                        Isso define o modelo inicial do cardápio. Você pode personalizar tudo depois.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:gap-4">
                      {STORE_PROFILES.map((profile) => {
                        const Icon = profile.icon;
                        const selectedType = form.profileCode === profile.code;
                        return (
                          <button
                            key={profile.code}
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setForm((value) => ({
                                ...value,
                                profileCode: profile.code,
                                otherBusinessType:
                                  profile.code === "outros" ? value.otherBusinessType : "",
                              }));
                              setErrors((value) => ({
                                ...value,
                                profileCode: "",
                                otherBusinessType: "",
                              }));
                            }}
                            className={cn(
                              "relative min-h-[112px] rounded-[20px] border p-3.5 text-left transition sm:min-h-[126px] sm:p-4",
                              profile.code === "outros" && "col-span-2 min-h-[92px] sm:min-h-[100px]",
                              selectedType
                                ? "border-brand bg-brand-soft/50 shadow-[0_10px_26px_rgba(255,77,0,.09)] ring-1 ring-brand/20"
                                : "border-border bg-card hover:border-foreground/25 hover:shadow-[0_10px_28px_rgba(23,18,22,.05)]",
                            )}
                          >
                            {selectedType ? (
                              <span className="absolute right-3 top-3 flex size-6 items-center justify-center rounded-full bg-foreground text-background">
                                <Check className="size-3.5" />
                              </span>
                            ) : null}
                            <div
                              className={cn(
                                "mb-3 flex size-10 items-center justify-center rounded-2xl bg-brand-soft text-foreground sm:size-11",
                                profile.code === "outros" && "mb-0 mr-3 inline-flex align-middle",
                              )}
                            >
                              <Icon className="size-5" />
                            </div>
                            <div className={cn(profile.code === "outros" && "inline-block align-middle") }>
                              <span className="block pr-5 text-sm font-extrabold leading-5 text-foreground sm:text-base">
                                {profile.name}
                              </span>
                              <span className="mt-1 block text-xs leading-5 text-muted-foreground sm:text-sm">
                                {profile.hint}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-2"><FieldError value={errors.profileCode} /></div>
                  </div>

                  {form.profileCode === "outros" ? (
                    <div className="space-y-2.5 rounded-[20px] border border-dashed border-foreground/25 bg-surface-muted/70 p-4 sm:p-5">
                      <Label htmlFor="otherBusinessType" className="font-bold text-foreground">
                        Qual é o seu tipo de negócio?
                      </Label>
                      <Input
                        id="otherBusinessType"
                        value={form.otherBusinessType}
                        onChange={set("otherBusinessType")}
                        maxLength={80}
                        placeholder="Ex.: rotisserie, loja de bolos, empório…"
                        className={inputClass}
                      />
                      <p className="text-xs leading-5 text-muted-foreground">
                        Usaremos essa informação para preparar a configuração inicial da sua loja.
                      </p>
                      <FieldError value={errors.otherBusinessType} />
                    </div>
                  ) : null}
                </div>
              ) : null}

              {step === 1 ? (
                <div className="mt-7 grid gap-5 sm:grid-cols-2">
                  <div className="space-y-2.5 sm:col-span-2">
                    <Label htmlFor="phone" className="font-bold text-foreground">WhatsApp</Label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-foreground" />
                      <Input
                        id="phone"
                        inputMode="tel"
                        value={form.phone}
                        onChange={set("phone")}
                        placeholder="(00) 00000-0000"
                        className={cn(inputClass, "pl-12")}
                      />
                    </div>
                    <FieldError value={errors.phone} />
                  </div>

                  <div className="space-y-2.5">
                    <Label htmlFor="city" className="font-bold text-foreground">Cidade</Label>
                    <div className="relative">
                      <MapPin className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-foreground" />
                      <Input
                        id="city"
                        value={form.city}
                        onChange={set("city")}
                        placeholder="Sua cidade"
                        className={cn(inputClass, "pl-12")}
                      />
                    </div>
                    <FieldError value={errors.city} />
                  </div>

                  <div className="space-y-2.5">
                    <Label htmlFor="state" className="font-bold text-foreground">UF</Label>
                    <select
                      id="state"
                      value={form.state}
                      onChange={(event) =>
                        setForm((value) => ({ ...value, state: event.target.value }))
                      }
                      className={cn(inputClass, "w-full appearance-none border px-4")}
                      aria-label="Estado (UF)"
                    >
                      <option value="">Escolha o estado</option>
                      {BRAZILIAN_UFS.map((uf) => (
                        <option key={uf.code} value={uf.code}>
                          {uf.code} — {uf.name}
                        </option>
                      ))}
                    </select>
                    <FieldError value={errors.state} />
                  </div>
                </div>
              ) : null}

              {step === 2 ? (
                <div className="mt-7 space-y-5">
                  <div className="space-y-2.5">
                    <Label htmlFor="ownerName" className="font-bold text-foreground">Seu nome</Label>
                    <div className="relative">
                      <UserRound className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-foreground" />
                      <Input
                        id="ownerName"
                        value={form.ownerName}
                        onChange={set("ownerName")}
                        placeholder="Nome do responsável"
                        className={cn(inputClass, "pl-12")}
                      />
                    </div>
                    <FieldError value={errors.ownerName} />
                  </div>

                  <div className="space-y-2.5">
                    <Label htmlFor="email" className="font-bold text-foreground">E-mail de acesso</Label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-foreground" />
                      <Input
                        id="email"
                        type="email"
                        inputMode="email"
                        autoComplete="username"
                        value={form.email}
                        onChange={set("email")}
                        placeholder="seu@email.com"
                        className={cn(inputClass, "pl-12")}
                      />
                    </div>
                    <FieldError value={errors.email} />
                  </div>

                  <div>
                    <PasswordField
                      id="password"
                      label="Senha"
                      autoComplete="new-password"
                      value={form.password}
                      onChange={(value) => setForm((current) => ({ ...current, password: value }))}
                      error={errors.password}
                    />
                  </div>
                </div>
              ) : null}

              {step === 3 ? (
                <div className="mt-7 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-[20px] border border-border bg-background p-4 sm:p-5">
                    <p className="text-xs font-extrabold uppercase tracking-[.12em] text-muted-foreground">Sua loja</p>
                    <p className="mt-2 text-lg font-extrabold text-foreground">{form.storeName}</p>
                    <p className="mt-1 text-sm text-muted-foreground">/loja/{effectiveSlug}</p>
                  </div>
                  <div className="rounded-[20px] border border-border bg-background p-4 sm:p-5">
                    <p className="text-xs font-extrabold uppercase tracking-[.12em] text-muted-foreground">Tipo</p>
                    <p className="mt-2 text-lg font-extrabold text-foreground">
                      {selectedProfile?.name}
                    </p>
                    {form.profileCode === "outros" ? (
                      <p className="mt-1 text-sm text-muted-foreground">{form.otherBusinessType.trim()}</p>
                    ) : null}
                  </div>
                  <div className="rounded-[20px] border border-border bg-background p-4 sm:p-5">
                    <p className="text-xs font-extrabold uppercase tracking-[.12em] text-muted-foreground">Local</p>
                    <p className="mt-2 text-base font-bold text-foreground">{form.city}/{form.state}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{form.phone}</p>
                  </div>
                  <div className="rounded-[20px] border border-border bg-background p-4 sm:p-5">
                    <p className="text-xs font-extrabold uppercase tracking-[.12em] text-muted-foreground">Acesso</p>
                    <p className="mt-2 text-base font-bold text-foreground">{form.ownerName}</p>
                    <p className="mt-1 break-all text-sm text-muted-foreground">{form.email}</p>
                  </div>
                  <div className="sm:col-span-2 rounded-[20px] border border-foreground/12 bg-surface-muted p-4 sm:p-5">
                    <p className="font-bold text-foreground">
                      {paid
                        ? `Depois de criar a loja, você continuará para o Plano ${PLAN_NAMES[selected.plan]}.`
                        : "Sua loja começará no Plano Gratuito."}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="sticky bottom-0 z-10 border-t border-border bg-card/95 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:static sm:px-7 sm:py-5 lg:px-8">
              <div className="flex gap-3">
                {step > 0 ? (
                  <button
                    type="button"
                    onClick={goBack}
                    disabled={busy}
                    className="inline-flex h-14 min-w-[108px] items-center justify-center gap-2 rounded-2xl border border-input bg-surface px-5 text-sm font-extrabold text-foreground transition hover:bg-surface-muted disabled:opacity-50"
                  >
                    <ArrowLeft className="size-4" /> Voltar
                  </button>
                ) : null}
                <button
                  type={step === 3 ? "submit" : "button"}
                  onClick={step < 3 ? () => void advance() : undefined}
                  disabled={busy || slugChecking}
                  className="inline-flex h-14 flex-1 items-center justify-center rounded-2xl bg-brand px-5 text-center text-base font-extrabold text-brand-foreground shadow-[0_10px_24px_rgba(255,77,0,.20)] transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy
                    ? "Criando loja…"
                    : slugChecking && step === 0
                      ? "Conferindo endereço…"
                      : step === 3
                        ? paid
                          ? "Criar loja e continuar"
                          : "Criar loja grátis"
                        : "Continuar"}
                </button>
              </div>
              <p className="mt-3 text-center text-xs text-muted-foreground sm:hidden">
                Já possui conta?{" "}
                <Link to="/entrar/loja" className="font-bold text-foreground">
                  Entrar
                </Link>
              </p>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
