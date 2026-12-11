# Onda 1 — Auditoria Total do Comandiva (síntese do coordenador)

Data: 10/12/2026 · Base: main `9e0b540d` · Relatórios-fonte: `onda1-ux.md`, `onda1-seguranca.md`, `onda1-performance.md`, `onda1-erros.md`, `onda1-codigo.md` (nesta pasta) · Prints: `prints-onda1/` (29, conferidos um a um pela frente de UX; os 3 P0/P1-chave reconferidos pelo coordenador).

## Método e limitações honestas
- 4 das 5 frentes foram impedidas pelo runtime de executar comandos dentro da worktree (alerta de segurança do ambiente); UX executou (prints reais + DOM medido) e o coordenador rodou o `npm run check` por conta própria para fechar o placar (resultado na seção "Placar do check").
- Áreas logadas (/app/loja, /app/entregador, /admin) foram auditadas por código (sem credencial local) — notas sinalizadas como tal.

## Placar do check (coordenador, worktree limpa da main 9e0b540d)
**9/9 VERDE** — hygiene ✓, db-static ✓ (197 migrations verificadas), merchant-ux ✓, user-brand ✓, storefront-ux ✓, lint:ci ✓, build ✓, typecheck ✓, smoke ✓ (5/5 rotas 200). Log: `/tmp/perfeicao-check-onda1.log`. Ou seja: a base está íntegra; os problemas são de experiência, performance e endurecimento — não de quebra de build. (Fecha o E-01 de processo da frente de erros.) Ressalva registrada: os checks de UX são por marcadores de string e o smoke não executa o cliente — verde neles não prova tela boa; por isso os prints mandam.

---

## P0 — segurança ou erro que impede uso / promete errado

| # | Achado | Evidência | Correção (Onda 2) |
|---|--------|-----------|-------------------|
| P0-1 | **Webhook iFood fail-open**: sem `IFOOD_WEBHOOK_SECRET` no ambiente, POST anônimo injeta pedidos via service_role (`comandiva-ifood-webhook/index.ts:229-237`; `verify_jwt=false` no config.toml). Todos os outros webhooks são fail-closed (503). | onda1-seguranca.md P0-1 | 503 sem segredo + teste de contrato (Lote S1) |
| P0-2 | **Vitrine/carrinho/checkout = tela branca** quando a loja não existe ou o backend falha: slug inválido fica ~10s+ em branco nas 3 larguras; estado de erro/"loja não encontrada" não renderiza (`loja/$slug/route.tsx`, `ssr:false`). | prints `loja-slug-invalido-*`, `carrinho-360`, `checkout-360` (conferidos pelo coordenador) | Estados de erro/não-encontrado reais e rápidos (Lote V1) |
| P0-3 | **Landing com overflow horizontal em TODAS as larguras** (scrollWidth 552/896/1408 vs viewport 360/768/1280); no 360 o CTA do header vira bolha laranja com texto em 3 linhas e o mock do celular é cortado. | print `landing-360` (conferido pelo coordenador) | Corrigir a causa do overflow + header mobile (Lote L1) |
| P0-4 | **Checkout público com URL da Edge do Stripe hardcoded com o ref do projeto** (`src/storefront/checkout/checkout.api.ts:12-13`), fetch cru fora do cliente configurado — troca de ambiente quebra o checkout em silêncio. | onda1-codigo.md | Usar cliente/env configurado (Lote V1) |
| P0-5 | **Falha de pagamento APÓS o pedido criado vira "erro total"**: `createStripeOrderCheckout` sem catch depois da criação; recibo não salva; UI diz que falhou uma compra que existe. | onda1-codigo.md (`postOrder` ≈L117-145) | Tratar como "pedido criado, pagamento pendente" com retomada (Lote V1) |
| P0-6 | **Fallbacks hardcoded de ambiente**: URL do Supabase literal em `src/routes/__root.tsx:37-40` (contra o AGENTS.md do repo) e `PUBLIC_SITE_ORIGIN` fixo em `src/lib/site.functions.ts:4` (canonical/OG quebram com domínio próprio). | onda1-codigo.md | Env vars com fallback documentado (Lote F1) |
| P0-7 | **Landing promete o desenho antigo**: claims "0% de comissão / Comece grátis" escritos à mão em `src/routes/index.tsx`, enquanto a cobrança real é configurável no admin (grátis até 50 pedidos/mês, depois R$ 1,29/pedido). Se a config mudar, a landing mente. | onda1-codigo.md | Claims derivados da config de billing (RPC já existe) com fallback honesto (Lote L1) |

## P1 — UX que confunde / endurecimento importante (seleção consolidada)

**Segurança**
- S-P1-1 Grants amplos de `authenticated` vigentes desde o lote 0059 (INSERT/UPDATE/DELETE/TRUNCATE em 9 tabelas); a revogação prometida no lote 0258 "para passo separado" nunca veio. → **Lote SQL 0290** pronto nesta onda; aplicação no vivo é do agente principal.
- S-P1-2 Sem CSP, sem frame-ancestors/X-Frame-Options, sem HSTS (`src/server.ts:21-35`).
- S-P1-3 Sessão + endereços do cliente em localStorage (risco composto com a falta de CSP).
- S-P1-4 ZIPs de ativos (~59 MB) versionados na raiz sem inventário.

**Cliente final (vitrine)**
- V-P1-1 **Wizard obrigatório de até 9 telas antes do primeiro produto** — decisão do coordenador (delegada): cardápio primeiro; identificação/endereço só quando necessário (checkout ou entrega). Registrado como decisão D-PF1.
- V-P1-2 Checkout: falha de rede ao buscar formas de pagamento vira "a loja ainda não publicou formas de pagamento" (falso) e sem retry.
- V-P1-3 Waterfall RPC → `signMany` em loja e catálogo (2 cadeias × 2 ondas) antes da 1ª imagem; capa/LCP é PNG default por segmento, sem srcSet/dimensões.
- V-P1-4 Catálogo sem virtualização + 1 IntersectionObserver e `will-change` por produto (Reveal).
- V-P1-5 Contraste: branco sobre `#FF4D00` = 3,33:1 (AA exige 4,5:1); no dark da vitrine 2,59:1. A landing usa tinta sobre laranja (5,56:1, certo) — padronizar no padrão da landing.

**Auth / criar-loja**
- A-P1-1 `/recuperar-acesso` afirma sucesso mesmo offline/com campo vazio e sem validar e-mail.
- A-P1-2 `/recuperar-acesso` visualmente é outro produto (h-12 sem ícone vs h-14/2xl dos logins).
- A-P1-3 Criar-loja: corrida do slug (avança antes de `verifySlug` voltar); `validate()` sobrescreve erros de etapas anteriores; barra fixa "Continuar" cobre o campo de endereço no 360 (print conferido pelo coordenador); UF em texto livre.
- A-P1-4 Loading global = texto "Carregando…" sem marca; sessão válida + `authContext` nulo = beco entre RequireAuth e PublicOnlyRoute.

**Áreas logadas (por código)**
- G-P1-1 Entregador: rótulos de 10–11px uppercase com tracking largo em missão/pagamento/devolução — ilegível sob sol na rua.
- G-P1-2 Admin: 12+ métricas com jargão (MRR, GMV, "Radar executivo") antes de qualquer ação; tabela com scroll horizontal no mobile.
- G-P1-3 Painel da loja: 11 itens de menu + ~19 subpáginas; rótulos de 10px na bottom-nav mobile.

**Performance/fundação**
- F-P1-1 `BrandLogo` usa PNG de 2072px havendo SVG (exibido a 32–36px, sem dimensões).
- F-P1-2 Fontes: Google Fonts externo, 8 variantes, sem preload/self-host.
- F-P1-3 Hero da landing re-renderiza a cada 4,2s sem pausa; `backdrop-blur` contínuo sobre scroll.
- F-P1-4 Fundação de tokens frágil: `styles.css` ainda define a marca antiga teal `#0FB5A5` sobrescrita por `comandiva-theme.css`; 8 CSS "polish" globais com 103 `!important`; fallback do storefront (`public-edge.client.ts`) ainda usa teal + "preparo 30 min" inventado.
- F-P1-5 Rotas públicas de andaime: `/design-system` e `/preview/cardapio|wizard (+$theme)` no ar só com `noindex` — corte autorizado pelo dono (o lar autenticado é `/admin/previews`).

## P2 — polimento (resumo; detalhe nos relatórios-fonte)
- Contador do entregador mostra "0" quando a query falha (deveria mostrar erro/retry).
- Landing sem `pendingComponent`/`errorComponent` próprios (falha de planos derruba a home).
- `ProductConfigurator`+`Sheet`+`Dialog` estáticos na rota da vitrine (lazy adiável).
- TanStack Query: `staleTime` global único de 30s sem `gcTime` customizado; `defaultPreloadStaleTime: 0`.
- RLS ausente em 14 tabelas `private.*` (mitigado: schema não exposto + grants revogados) — endurecer no lote 0290 se for seguro.
- CORS `*` em 3 rotas públicas do storefront; health de webhooks expõe se segredo está configurado; webhooks sem rate limit próprio.
- Chave publishable literal em `src/integrations/supabase/client.ts:7` (pública por desenho, mas diverge do AGENTS.md).
- Grant anon de phone/whatsapp/lat/long de lojas ativas (lote 0006) — revisar necessidade.
- Checks de UX por string (merchant-ux/storefront-ux) são frágeis — falso verde/vermelho possível.
- ~59 MB de ZIPs na raiz também inflam o clone de todo mundo (mesmo item de S-P1-4).

## Pontos fortes (não regredir)
- Zero segredos reais no repo; nenhuma policy `USING(true)` em 289 lotes; RLS forçada em todo o `public`; isolamento por loja via `is_store_member/has_permission` como padrão; assinaturas de webhook corretas (Stripe/Connect/Resend/Meta); workers gated por segredo no Vault.
- Vitrine é a melhor superfície (8,5–9,0) e logins são sólidos (8,0–8,5); erro global em PT simples; checkout com catálogo de erros 100% humano + idempotência; fotos de lojista otimizadas no upload (WebP ≤1600px).
- Billing por uso já segue o padrão certo (regra em RPC de config, sem valor fixo no código).

## Plano da Onda 2 (lotes por superfície, branch+PR+check verde cada)
1. **Lote S1 — Segurança imediata:** iFood webhook fail-closed (P0-1) + headers CSP/HSTS/frame-ancestors (S-P1-2) + lote SQL **0290** (revoga grants excessivos de `authenticated`; endurece `private.*` se seguro) pronto para o agente principal aplicar + inventário/remoção dos ZIPs da raiz (S-P1-4).
2. **Lote V1 — Vitrine do cliente:** tela branca (P0-2), checkout (P0-4, P0-5, V-P1-2), wizard depois do cardápio (V-P1-1, decisão D-PF1), contraste do primário (V-P1-5), capas WebP com dimensões (V-P1-3 parcial).
3. **Lote L1 — Landing:** overflow + header mobile (P0-3), claims a partir da config (P0-7), pending/error próprios, pausa do hero fora de vista (F-P1-3 parcial).
4. **Lote A1 — Auth e criar-loja:** A-P1-1…A-P1-4 + consistência visual do recuperar-acesso.
5. **Lote G1 — Áreas logadas:** entregador legível na rua (G-P1-1), admin sem jargão na frente (G-P1-2), rótulos da bottom-nav (G-P1-3).
6. **Lote F1 — Fundação e performance:** env/origins (P0-6), tokens (remove teal de `styles.css` e do fallback do storefront — F-P1-4), BrandLogo SVG (F-P1-1), fontes preload (F-P1-2), corte de `/preview`+`/design-system` (F-P1-5), `signMany` (V-P1-3) e virtualização (V-P1-4) se couberem sem risco — senão ficam registrados com o porquê.

## Decisões registradas (delegação do dono)
- **D-PF1:** na vitrine, o cardápio vem primeiro; o wizard de identificação só aparece quando o cliente vai fechar pedido que exige endereço — nunca como portão da leitura do cardápio. (Padrão dos concorrentes diretos e do benchmark já feito.)
- **D-PF2:** texto sobre a cor primária passa a ser a tinta `#171216` (padrão que a landing já usa e que passa no WCAG AA), não branco.
