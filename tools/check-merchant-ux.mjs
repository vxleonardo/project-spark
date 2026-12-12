// Guardião de UX do lojista — escopo e limites (Ciclo 3, P2-Código):
// este arquivo é um guardião de PRESENÇA/ESTRUTURA, não um teste de
// comportamento. Ele prova que superfícies, marcadores e invariantes
// continuam no código; o comportamento em si é provado pelo smoke de
// rotas, pelos retestes E2E e pelas conferências visuais registradas no
// Programa Perfeição. Onde a estrutura é uma lista de objetos (NAV_ITEMS),
// a verificação é ESTRUTURAL (parse por campos, tolerante a formatação e
// à ordem das propriedades) em vez de string exata — uma reformatação
// legítima (prettier, quebra de linha, reordenação) não pode reprovar o
// guardião, e remover/alterar um campo continua reprovando.
import { access, readdir, readFile } from "node:fs/promises";
import { extname, join, relative } from "node:path";

const root = process.cwd();
const merchantRoutesRoot = join(root, "src/routes/app/loja");
const merchantShellPath = join(root, "src/routes/app/loja.tsx");
const merchantHomePath = join(merchantRoutesRoot, "index.tsx");
const merchantOrdersPath = join(merchantRoutesRoot, "pedidos.tsx");
const deliveriesPath = join(merchantRoutesRoot, "entregas.tsx");
const legacySmartDeliveryPath = join(merchantRoutesRoot, "smart-delivery.tsx");
const storeScopePath = join(root, "src/store-scope/StoreScopeProvider.tsx");
const atendimentoPath = join(merchantRoutesRoot, "configuracoes/atendimento.tsx");
const manualOpenApiPath = join(root, "src/store-config/manual-open.ts");
const obsoleteThemePath = join(root, "src/purple-overrides.css");
const criticalSurfaces = [
  join(root, "src/components/store/AddonPurchaseReadiness.tsx"),
  join(root, "src/components/store/BillingStatusBanner.tsx"),
  join(root, "src/components/store/NewOrderAlertControl.tsx"),
  join(root, "src/components/store/WhatsAppAutomationControlCard.tsx"),
  join(root, "src/components/store/WhatsAppEvolutionConnectionCard.tsx"),
  storeScopePath,
];

const violations = [];

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else if ([".ts", ".tsx"].includes(extname(entry.name))) files.push(path);
  }
  return files;
}

function fail(path, message) {
  violations.push(`${relative(root, path)}: ${message}`);
}

function checkBrand(source, path) {
  if (/Pediu\s*Aqui|PediuAqui/i.test(source)) {
    fail(path, "marca antiga encontrada em superfície do lojista");
  }
}

const merchantFiles = await walk(merchantRoutesRoot);
for (const path of merchantFiles) {
  const source = await readFile(path, "utf8");
  checkBrand(source, path);

  if (/(?:bg|text|border|ring|from|via|to)-\[#(?:[0-9a-fA-F]{3,8})\]/.test(source)) {
    fail(path, "classe Tailwind com cor hexadecimal crua; use tokens semânticos da Comandiva");
  }

  if (/authContext\?*\.store_ids\?*\.\[?0\]?|store_ids\s*\[\s*0\s*\]/.test(source)) {
    fail(path, "seleção local da primeira loja encontrada; use o StoreScopeProvider global");
  }
}

for (const path of criticalSurfaces) {
  const source = await readFile(path, "utf8");
  checkBrand(source, path);
}

const shellSource = await readFile(merchantShellPath, "utf8");
// Marcadores de presença do shell (hooks/componentes ligados): presença é
// a verificação certa aqui — não há lista de objetos pra parsear.
for (const required of [
  "useStoreScope",
  "StoreSwitcher",
  "Navegação principal",
  "useOrderRealtime",
  "NewOrderAlertControl",
]) {
  if (!shellSource.includes(required)) fail(merchantShellPath, `shell global sem marcador obrigatório: ${required}`);
}

// Navegação mobile: verificação ESTRUTURAL de NAV_ITEMS (não string
// exata). Extrai o array, separa os objetos literais e lê label/icon/
// section/mobile campo a campo — tolerante a formatação, quebra de linha
// e ordem das propriedades; sensível a qualquer mudança real de conteúdo.
function parseNavItems(source) {
  const anchor = source.indexOf("const NAV_ITEMS");
  if (anchor < 0) return null;
  const open = source.indexOf("[", anchor);
  const close = source.indexOf("];", open);
  if (open < 0 || close < 0) return null;
  const block = source.slice(open, close);
  const items = [];
  for (const objectMatch of block.matchAll(/\{([^{}]*)\}/g)) {
    const body = objectMatch[1];
    const field = (name) =>
      body.match(new RegExp(`${name}:\\s*"([^"]+)"`))?.[1] ??
      body.match(new RegExp(`${name}:\\s*([A-Za-z0-9_]+)`))?.[1] ??
      null;
    items.push({
      to: field("to"),
      label: field("label"),
      icon: field("icon"),
      section: field("section"),
      mobile: /\bmobile:\s*true\b/.test(body),
    });
  }
  return items;
}
const navItems = parseNavItems(shellSource);
if (!navItems) {
  fail(merchantShellPath, "NAV_ITEMS não encontrado ou ilegível no shell global");
} else {
  // Navegação completa do lojista: verificação ESTRUTURAL sobre os campos
  // parseados de NAV_ITEMS (antes era `includes` de cada rótulo no arquivo
  // inteiro — um rótulo citado em comentário ou em outra superfície
  // passava sem o item existir, e a lista proibida varria texto que não é
  // navegação, como os casos especiais de isActive).
  for (const requiredNav of [
    { label: "Início", to: "/app/loja", section: "Operação" },
    { label: "Pedidos", to: "/app/loja/pedidos", section: "Operação" },
    { label: "Cozinha", to: "/app/loja/cozinha", section: "Operação" },
    { label: "Cardápio", to: "/app/loja/cardapio", section: "Operação" },
    { label: "Entregas", to: "/app/loja/entregas", section: "Operação" },
    { label: "Clientes", to: "/app/loja/crescimento", section: "Gestão" },
    { label: "WhatsApp", to: "/app/loja/whatsapp", section: "Gestão" },
    { label: "Relatórios", to: "/app/loja/relatorios/entregas", section: "Gestão" },
    { label: "Equipe", to: "/app/loja/equipe", section: "Gestão" },
    { label: "Recursos", to: "/app/loja/modulos", section: "Conta" },
    { label: "Configurações", to: "/app/loja/configuracoes", section: "Conta" },
  ]) {
    const found = navItems.some(
      (item) =>
        item.label === requiredNav.label &&
        item.to === requiredNav.to &&
        item.section === requiredNav.section,
    );
    if (!found) {
      fail(
        merchantShellPath,
        `item de navegação obrigatório ausente ou alterado: ${requiredNav.label} (${requiredNav.to}, ${requiredNav.section})`,
      );
    }
  }
  // Áreas fora da navegação principal do lojista: a proibição vale pro
  // DESTINO (campo `to`) e pro rótulo dos itens — não pro arquivo inteiro.
  for (const item of navItems) {
    for (const forbiddenTo of ["/app/loja/avaliacoes", "/app/loja/financeiro", "/app/loja/ajuda"]) {
      if (item.to === forbiddenTo || item.to?.startsWith(`${forbiddenTo}/`)) {
        fail(merchantShellPath, `item não deve estar na navegação principal do lojista: ${forbiddenTo}`);
      }
    }
    if (item.label?.startsWith("Plano")) {
      fail(merchantShellPath, `item não deve estar na navegação principal do lojista: label "${item.label}"`);
    }
  }
  const mobileItems = navItems.filter((item) => item.mobile);
  if (mobileItems.length !== 4) {
    fail(merchantShellPath, `mobile deve ter exatamente 4 itens primários antes de Mais; encontrado: ${mobileItems.length}`);
  }
  for (const requiredMobile of [
    { label: "Início", icon: "LayoutGrid", section: "Operação" },
    { label: "Pedidos", icon: "ShoppingBag", section: "Operação" },
    { label: "Cozinha", icon: "ChefHat", section: "Operação" },
    { label: "Cardápio", icon: "UtensilsCrossed", section: "Operação" },
  ]) {
    const found = mobileItems.some(
      (item) =>
        item.label === requiredMobile.label &&
        item.icon === requiredMobile.icon &&
        item.section === requiredMobile.section,
    );
    if (!found) {
      fail(
        merchantShellPath,
        `item mobile obrigatório ausente ou alterado: ${requiredMobile.label} (${requiredMobile.icon}, ${requiredMobile.section}, mobile: true)`,
      );
    }
  }
}

const homeSource = await readFile(merchantHomePath, "utf8");
for (const required of ["Fila de prioridade", "PriorityOrderItem", "useOrderTransition"]) {
  if (!homeSource.includes(required)) fail(merchantHomePath, `central operacional sem marcador obrigatório: ${required}`);
}
for (const forbidden of [
  '/app/loja/avaliacoes',
  '/app/loja/financeiro',
  '/app/loja/ajuda',
  'useStoreFinancialCenter',
  'useStoreReviewCenter',
  'useStoreSupportCenter',
  'Stripe',
]) {
  if (homeSource.includes(forbidden)) fail(merchantHomePath, `home operacional contém área ou detalhe fora do escopo auditado: ${forbidden}`);
}

const ordersSource = await readFile(merchantOrdersPath, "utf8");
for (const required of ["delayedOnly", "fulfillment", "Filtrar pedidos", "ORDER_QUEUES"]) {
  if (!ordersSource.includes(required)) fail(merchantOrdersPath, `pedidos sem elemento operacional obrigatório: ${required}`);
}
// Lote H (10/12/2026): "iFood" saiu da lista — a integracao com a
// Merchant API agora existe de verdade (vinculo em Configuracoes ->
// Integracoes) e o selo do canal no pedido e informacao operacional,
// nao filtro. Os filtros inventados continuam proibidos.
for (const forbidden of ["paymentFilter", "valueFilter", "periodFilter"]) {
  if (ordersSource.includes(forbidden)) fail(merchantOrdersPath, `filtro não suportado ou inventado encontrado: ${forbidden}`);
}

const deliveriesSource = await readFile(deliveriesPath, "utf8");
for (const forbidden of ["useSetStoreSmartDeliveryPause", "smart.jobs", "routesUsage", "pauseReason", "Pausar rotas", "kill switch", "API key"]) {
  if (deliveriesSource.includes(forbidden)) fail(deliveriesPath, `detalhe técnico/controle interno exposto ao lojista: ${forbidden}`);
}
if (!deliveriesSource.includes("Estimativa inteligente de entrega")) {
  fail(deliveriesPath, "central de Entregas deve expor apenas estado simples da estimativa inteligente");
}

const scopeSource = await readFile(storeScopePath, "utf8");
if (!scopeSource.includes("queryClient.invalidateQueries({ type: \"active\" })")) {
  fail(storeScopePath, "troca global de loja deve invalidar consultas ativas");
}
if (scopeSource.includes("/{store.slug}")) {
  fail(storeScopePath, "slug técnico não deve aparecer como informação principal na escolha de operação");
}

const atendimentoSource = await readFile(atendimentoPath, "utf8");
for (const required of ["manualOpen", "setManualStoreOpen", "Loja aberta manualmente", "Loja fechada manualmente"]) {
  if (!atendimentoSource.includes(required)) fail(atendimentoPath, `controle operacional manual incompleto: ${required}`);
}
const manualOpenApiSource = await readFile(manualOpenApiPath, "utf8");
if (!manualOpenApiSource.includes("set_my_store_manual_open")) {
  fail(manualOpenApiPath, "cliente do controle manual não chama o RPC autorizado");
}

const smartDeliverySource = await readFile(legacySmartDeliveryPath, "utf8");
if (!smartDeliverySource.includes("redirect") || !smartDeliverySource.includes("/app/loja/entregas")) {
  fail(legacySmartDeliveryPath, "deep link técnico deve redirecionar para a central de Entregas");
}

try {
  await access(obsoleteThemePath);
  fail(obsoleteThemePath, "override visual legado voltou ao repositório; a camada oficial é comandiva-theme.css");
} catch {
  // Ausência esperada.
}

// Issue #2 — provisionamento de entregador recuperável entre Auth e banco.
// (a) A tela de novo entregador mantém a chave de idempotência estável por
//     payload (idempotencyRef): gerar uma chave nova a cada submit quebra o
//     replay da intenção quando a resposta se perde após o commit.
// (b) A compensação da Edge só apaga a conta Auth criada na própria
//     tentativa (guarda !reusedAuthUser): apagar uma conta reutilizada pode
//     destruir o acesso vivo de um entregador de outra loja.
const newCourierPath = join(merchantRoutesRoot, "entregadores/novo.tsx");
const newCourierSource = await readFile(newCourierPath, "utf8");
if (!newCourierSource.includes("idempotencyRef")) {
  fail(newCourierPath, "criação de entregador sem chave de idempotência estável por payload (issue #2)");
}
if (/const idempotencyKey = `create-\$\{crypto\.randomUUID\(\)\}`;/.test(newCourierSource)) {
  fail(newCourierPath, "chave de idempotência gerada a cada submit; retry após resposta perdida nunca reencontra a intenção (issue #2)");
}
const backendApiPath = join(root, "supabase/functions/pediu-backend-api/index.ts");
const backendApiSource = await readFile(backendApiPath, "utf8");
if (!backendApiSource.includes("if (!reusedAuthUser)")) {
  fail(backendApiPath, "compensação do create_courier pode apagar conta Auth reutilizada de outro entregador (issue #2)");
}

if (violations.length > 0) {
  console.error("Merchant UX guard falhou:\n");
  for (const violation of violations) console.error(`- ${violation}`);
  process.exit(1);
}

console.log(`Merchant UX guard passed (${merchantFiles.length + criticalSurfaces.length} superfícies verificadas).`);
