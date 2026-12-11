# Programa Perfeição — Comandiva · Progresso contínuo

Missão do dono (10/12/2026): auditar → corrigir → polir em ciclos até 100% em: bonito/cara de app global, fácil pra qualquer pessoa, rápido, responsivo, sem erro, anti-hack/seguro. Sem perguntar; direto no GitHub com o PAT; deploy pelo agente principal.

## Estado
- **Onda 1 (auditoria total): CONCLUÍDA em 10/12/2026.** Síntese: `onda1-auditoria.md` (7 P0, P1 consolidados, P2 resumidos; fontes: onda1-ux/seguranca/performance/erros/codigo.md; 29 prints em prints-onda1/).
- **Onda 2 (correções P0+P1): CONCLUÍDA em 10/12/2026** — os 6 lotes mergeados com `npm run check` verde em cada um:
  - S1 segurança — PR #93, merge `ad00f8c` (relatório `onda2-s1.md`)
  - V1 vitrine — PR #95, merge `3ccb67c` (relatório `onda2-v1.md`)
  - A1 auth/criar-loja — PR #96, merge `df705c1` (relatório `onda2-a1.md`)
  - G1 áreas logadas — PR #97, merge `e4b39f5` (relatório `onda2-g1.md`)
  - F1 fundação/performance — PR #98, merge `95f0b57` (relatório `onda2-f1.md`)
  - L1 landing — PR #99, merge `de01125` (relatório `onda2-l1.md`)
- **Regressão pós-Onda 2 (rodada 21:36 de 10/12):** `npm run check` VERDE na main `de01125` (worktree `perfeicao-wt`, exit 0; build + typecheck + smoke 5/5 rotas críticas 200). Prints `depois` do L1 (360 e 1280) abertos e conferidos pelo coordenador nesta rodada: sem overflow, header íntegro, claims genéricos verdadeiros enquanto o lote 0291 não é aplicado.
- Visibilidade no repo: PR #94 mergeado (docs/perfeicao/ com a síntese da Onda 1 + este PROGRESSO) — main `4e83660` à época.
- **Onda 3 (polimento + regressão completa): CONCLUÍDA em 10/12/2026** — relatório `onda3-final.md`. Regressão independente do coordenador na main `de01125`: check 9/9 verde; varredura HTTP (rotas públicas 200, `/preview/*` e `/design-system` 404, headers CSP/HSTS presentes, claims falsos fora do HTML); CI com replay ✅ e database-contracts ✅ (job `app` falha só no passo do secret `EDGE_PUBLISHABLE_KEY` — tentativa de cadastro via API deu 401, o PAT não tem permissão de Secrets). Bundle medido: JS+CSS 2,9 MB brutos, maior chunk 788 KB. Os P2 abaixo viram a pauta do ciclo 2. **Main `de01125` PRONTA PRA PUBLICAR (deploy é do agente principal).**

## Placar por critério do dono (estimativa com evidência, 10/12/2026)
| Critério | % | Evidência / o que falta |
|---|---|---|
| Sem erro | 90 | Check verde em todos os lotes + regressão na main; falta a prova visual pós-deploy das áreas logadas |
| Anti-hack / seguro | 85 | P0 de segurança fechados no código; lotes 0290/0291 aguardando aplicação no vivo; P2 de endurecimento na fila (CORS, health de webhooks, grant anon) |
| Responsivo | 90 | Overflow da landing provado resolvido em 360/768/1280 (medição de DOM no L1); bottom-nav e formulários corrigidos |
| Fácil pra qualquer pessoa | 85 | Auth, vitrine, admin e entregador simplificados/legíveis; falta o smoke visual logado pós-deploy (lista no relatório do G1) |
| Bonito / cara de app global | 85 | Rebrand + landing refeita + tokens unificados (fim do teal); polimento P2 restante |
| Rápido | 75 | BrandLogo SVG (−87%), fontes enxutas + preload, ZIPs aposentados; faltam lazy da vitrine e tuning de cache do TanStack Query |

## P0 da Onda 1 (7) — TODOS FECHADOS na Onda 2
1. Webhook iFood fail-open sem segredo → S1 ✅
2. Vitrine/carrinho/checkout em tela branca → V1 ✅
3. Landing com overflow horizontal → L1 ✅
4. Checkout com URL da Edge do Stripe hardcoded → V1 ✅
5. Falha de pagamento pós-pedido vira "erro total" → V1 ✅
6. Fallbacks hardcoded de ambiente → F1 ✅
7. Landing promete desenho antigo × billing configurável → L1 ✅ (claims derivados da config via lote 0291)

## Decisões do coordenador (delegação do dono)
- D-PF1: cardápio primeiro na vitrine; wizard só quando necessário (checkout/entrega).
- D-PF2: texto sobre a cor primária = tinta `#171216` (passa WCAG AA), não branco.

## Lotes SQL pendentes de aplicação no vivo (agente principal)
- **0290** (Lote S1): revoga grants excessivos de `authenticated` (lote 0059) + RLS nas tabelas `private.*`. Status: aguardando aplicação.
- **0291** (Lote L1): RPC pública mínima `get_public_usage_billing_config()` — expõe só enabled/freeOrdersPerMonth/pricePerOrderCents/currency da config de billing por uso pra landing derivar os claims. Replay no baseline; aguardando aplicação. Sem ele, a landing cai pros textos genéricos verdadeiros (comportamento seguro, conferido nos prints).

## Fila da Onda 3 (P2, na ordem)
1. **P2-Segurança:** CORS `*` nas 3 rotas públicas do storefront (`src/routes/api/public/storefront/$slug/{preco,produtos/$productId,recomendacoes}.ts` — confirmado no código em 10/12); health de webhooks expõe se o segredo está configurado; webhooks sem rate limit próprio; revisar grant anon de phone/whatsapp/lat/long de lojas ativas (lote 0006) — se mudar, lote SQL novo.
2. **P2-Performance:** lazy de `ProductConfigurator`+`Sheet`+`Dialog` na rota da vitrine; TanStack Query — `staleTime` global único de 30s sem `gcTime` customizado e `defaultPreloadStaleTime: 0` (revisar por tipo de dado, sem número mágico novo: constantes nomeadas).
3. **P2-Código:** chave publishable literal em `src/integrations/supabase/client.ts:7` (arquivo gerado — alinhar o gerador/`public-config.ts` em vez de editar na mão; pública por desenho, mas diverge do AGENTS.md); checks de UX por string (merchant-ux/storefront-ux) frágeis — endurecer ou documentar o limite.
4. **CI:** job `app` do GitHub Actions falha por falta do secret `EDGE_PUBLISHABLE_KEY` (chave publishable do Supabase, pública por desenho). O PAT do git não autentica o `gh` nesta máquina (`gh auth status` = não logado em 10/12) — configurar o secret é do agente principal/dono.
5. **Smoke visual pós-deploy (agente principal):** lista de 5 conferências das áreas logadas no fim do relatório `onda2-g1.md` (entregador, admin, bottom-nav da loja) — depende de deploy + login real.

## Pendências conhecidas fora do programa
- Leaked-password protection: bloqueada pelo plano Free do Supabase (decisão do dono de permanecer no Free).
- Deploy das Edge Functions do iFood e segredos das integrações: dependem do dono (Chrome dele / cadastro iFood).
