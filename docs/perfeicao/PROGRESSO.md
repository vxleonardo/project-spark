# Programa Perfeição — Comandiva · Progresso contínuo

Missão do dono (10/12/2026): auditar → corrigir → polir em ciclos até 100% em: bonito/cara de app global, fácil pra qualquer pessoa, rápido, responsivo, sem erro, anti-hack/seguro. Sem perguntar; direto no GitHub com o PAT; deploy pelo agente principal.

## Estado
- **Onda 1 (auditoria total): CONCLUÍDA em 10/12/2026.** Síntese: `onda1-auditoria.md` (7 P0, P1 consolidados, P2 resumidos; fontes: onda1-ux/seguranca/performance/erros/codigo.md; 29 prints em prints-onda1/).
- Base: main `9e0b540d` com `npm run check` **9/9 verde** (rodado pelo coordenador).
- **Onda 2 (correções P0+P1): EM ANDAMENTO** — lotes S1 (segurança), V1 (vitrine), A1 (auth/criar-loja) na leva 1; L1 (landing), G1 (áreas logadas), F1 (fundação/performance) na leva 2.
- Onda 3 (polimento P2 + regressão): pendente.

## P0 da Onda 1 (7)
1. Webhook iFood fail-open sem segredo → S1
2. Vitrine/carrinho/checkout em tela branca com loja/backend falho → V1
3. Landing com overflow horizontal em todas as larguras → L1
4. Checkout com URL da Edge do Stripe hardcoded → V1
5. Falha de pagamento pós-pedido vira "erro total" → V1
6. Fallbacks hardcoded de ambiente (Supabase URL, PUBLIC_SITE_ORIGIN) → F1
7. Landing promete desenho antigo × billing configurável → L1

## Decisões do coordenador (delegação do dono)
- D-PF1: cardápio primeiro na vitrine; wizard só quando necessário (checkout/entrega).
- D-PF2: texto sobre a cor primária = tinta `#171216` (passa WCAG AA), não branco.

## Lotes SQL pendentes de aplicação no vivo (agente principal)
- **0290** (será criado no Lote S1): revoga grants excessivos de `authenticated` (lote 0059) + RLS nas tabelas `private.*`. Status: aguardando criação no PR do S1.

## Pendências conhecidas fora do programa
- Leaked-password protection: bloqueada pelo plano Free do Supabase (decisão do dono de permanecer no Free).
- Deploy das Edge Functions do iFood e segredos das integrações: dependem do dono (Chrome dele / cadastro iFood).
