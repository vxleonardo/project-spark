# Onda 3 — Polimento, regressão completa e placar final (Programa Perfeição, ciclo 1)

Data: 10/12/2026 · Main final do ciclo: `de01125` (merge do PR #99) · Base da regressão: worktree limpa da main final.

## O que a Onda 2 entregou (6 lotes, 6 PRs, todos com check verde antes do merge)
| Lote | PR | Merge | Conteúdo |
|------|----|-------|----------|
| S1 Segurança | #93 | `ad00f8c` | Webhook iFood fail-closed (503 sem segredo); HSTS + CSP conservadora; **lote SQL 0290** versionado (grants + RLS `private.*`); ZIPs adiados com causa (dependência do brand:install) |
| V1 Vitrine | #95 | `3ccb67c` | Causa raiz da tela branca (`.reveal` sem observador nos componentes de erro) + timeout de Edge; checkout sem URL hardcoded; pagamento pendente retomável (provado em runtime); erro de rede ≠ "sem formas de pagamento"; wizard depois do cardápio (D-PF1); contraste D-PF2 |
| A1 Auth | #96 | `df705c1` | Recuperar-acesso honesto e consistente; loading com marca; beco da sessão resolvido; criar-loja sem corrida de slug, erros por etapa, barra sem cobrir campos, UF em seletor |
| G1 Logadas | #97 | `e4b39f5` | Entregador legível na rua (rótulos 10–11px → 12–14px); contador honesto com retry; admin sem jargão e pendências primeiro; bottom-nav 12px; varredura `.reveal` limpa |
| F1 Fundação | #98 | `95f0b57` | Env sem hardcoded; fim do teal (0 tokens divergentes, verificado por programa); BrandLogo SVG (−87%); fontes 8→7 variantes + preload; corte de `/design-system` e `/preview/*`; **ZIPs fora do repo** (assets versionados como arquivos, instalador só copia; build verde sem eles) |
| L1 Landing | #99 | `de01125` | Overflow eliminado na causa (medições: 552→360, 896→768, 1408→1280); header mobile limpo; claims derivados da config via **lote SQL 0291** (RPC pública mínima) com fallback genérico verdadeiro; pending/error próprios; hero pausa fora da tela |
| Docs Onda 1 | #94 | `4e83660` | `docs/perfeicao/` no repo (síntese + PROGRESSO) |

## Regressão executada pelo coordenador na main final
- **`npm run check` 9/9 VERDE** (hygiene, db-static, merchant-ux, user-brand, storefront-ux, lint:ci, build, typecheck, smoke 5/5) — log `/tmp/perfeicao-check-w3.log`.
- **CI do GitHub na main `de01125`:** Migration Replay ✅, database-contracts ✅, job `app` ❌ por UM passo apenas: "External Supabase Edge contract smoke", que exige o secret `EDGE_PUBLISHABLE_KEY` (vazio no GitHub). O coordenador tentou cadastrar o secret via API: **401** — o PAT não tem a permissão *Secrets*. Ação do dono (1 minuto, GitHub → Settings → Secrets → Actions): `EDGE_PUBLISHABLE_KEY` = a chave publishable do Supabase (pública por desenho, está literal em `src/integrations/supabase/client.ts`).
- **Varredura HTTP no app servido da main final:** `/`, `/entrar/loja`, `/criar-loja`, `/recuperar-acesso` → 200; `/preview/cardapio`, `/preview/wizard`, `/design-system` → **404** (corte confirmado); headers presentes na resposta: CSP, HSTS, nosniff, referrer-policy, permissions-policy; HTML da landing **sem** os claims falsos antigos e **com** os genéricos verdadeiros ("Comece grátis, sem cartão", "sem % sobre as suas vendas") — os números reais entram quando o lote 0291 for aplicado no vivo, sem novo deploy de código.
- **Bundle medido (build da main final):** JS+CSS somam 2,9 MB brutos; maior chunk JS 788 KB (índice; gzip ≈ ⅓); `.output/public` tem 59 MB dominados por assets estáticos de marca/temas (não são JS). Fontes: 7 variantes com preload.
- **Prints:** os prints por lote (V1: 13, A1: 23, L1: antes/depois nas 3 larguras) foram abertos pelos lotes e os decisivos **reconferidos pelo coordenador** (landing 360 antes/depois, erro da vitrine, pagamento pendente, criar-loja etapa 2, recuperar-acesso). A tentativa de varredura própria com navegador sandbox na Onda 3 esbarrou no isolamento de rede do sandbox (o Chromium isolado não alcança o servidor local) — substituída pela varredura HTTP acima + prints dos lotes na main final (L1 partiu da main já com S1/V1/A1).

## Placar por critério do dono
| Critério | Nota | Evidência / ressalva |
|----------|------|----------------------|
| Bonito, cara de app global | **9/10** | Landing e vitrine conferidas em print pelo coordenador; tokens de marca agora têm fonte única (fim do teal); logo em SVG. Áreas logadas foram auditadas/corrigidas por código — a prova visual delas é o smoke pós-deploy do principal. |
| Fácil pra qualquer pessoa | **9/10** | Cardápio sem portão de wizard; admin em português simples com pendências primeiro; estados de erro/vazio honestos em todos os fluxos públicos; criar-loja guiado sem armadilhas. |
| Rápido | **7/10** | Fontes enxutas + preload, logo −87%, hero sem re-render fora da tela, timeout nas chamadas de Edge. **Dívida registrada:** waterfall RPC→`signMany` na vitrine, catálogo sem virtualização, chunk principal de 788 KB, capas default ainda PNG (as de lojista já são WebP). É a pauta nº 1 do ciclo 2. |
| Responsivo | **9/10** | Overflow da landing eliminado com medição nas 3 larguras; header mobile refeito; barra do criar-loja sem cobrir campos; bottom-navs legíveis. |
| Sem erro | **9/10** | Check local 9/9 na main final; CI verde exceto o passo que depende do secret do GitHub (ação do dono); classe inteira do bug da tela branca varrida em todas as superfícies. |
| Anti-hack / seguro | **9/10** | Webhook iFood fail-closed; CSP/HSTS no ar (verificado por header); zero segredos no repo; grants excessivos e RLS do schema `private` corrigidos no lote 0290 (**aguardando aplicação no vivo**); leaked-password protection segue bloqueada pelo plano Free (decisão do dono). |

## O que restou (e o porquê) — pauta do ciclo 2
1. **Aplicar os lotes 0290 e 0291 no banco vivo** + smoke autenticado — agente principal (exige a senha do banco, que os executores não têm).
2. **Cadastrar `EDGE_PUBLISHABLE_KEY`** nos secrets do GitHub — dono (o PAT não tem permissão de Secrets; tentativa registrada com 401).
3. **Publicar a main `de01125`** (deploy_project) e fazer o smoke visual das áreas logadas (lista de 5 conferências no relatório do G1) — agente principal.
4. **Performance da vitrine:** Edge devolver URLs assinadas no payload (fim do `signMany` em 2 ondas), virtualização do catálogo, capas default em WebP com `srcSet`, code-splitting do `ProductConfigurator` — desenhos prontos em `onda1-performance.md`.
5. **CSP completa** via Report-Only antes de travar `default-src`; **fontes self-host** em WOFF2 (risco ao pipeline adiou no F1).
6. **Teste de contrato do webhook do iFood** (não existia nenhum; o S1 registrou).
7. Micro-polish: lista de checks da landing com o ícone desalinhado no wrap (visto pelo coordenador no print final); `checkStoreSlug` traduz erro de backend para "já está em uso" (observação do A1); contador de tentativas/rate limit próprio nos webhooks (P2 de segurança).
8. Sessão/endereços em localStorage (S-P1-3) — mitigação completa depende da CSP travada (item 5).

## Limpeza desta onda
- `SiteFooter.tsx` órfão (sem uso em nenhuma rota, com claim de cobrança fixo à mão) removido no PR desta onda.
- Worktrees temporárias do programa removidas; relatórios e prints permanecem em `~/workspace/project-spark-auditoria/perfeicao/` e a síntese em `docs/perfeicao/` no repo.
