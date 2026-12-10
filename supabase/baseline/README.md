# Baseline reconciliado do banco — Comandiva (Project Spark)

Este diretório é a **fonte versionada para reconstruir o banco do zero**: a
sequência completa e ordenada de SQL que gerou o projeto Supabase **comandiva**
(ref `tyoaawucsqmhvyibqmik`), hoje o banco oficial do app publicado.

## Estrutura

- `lotes/` — 289 arquivos `NNNN__<timestamp>_<nome>.sql`, aplicados em ordem
  numérica estrita (`0001` → `0289`).
- `MANIFESTO.csv` — mapa de cada lote: ordem, nome original, tamanho e tipo
  (original intacta × patch de reconciliação/correção).
- `replay/` — material do CI de replay integral (ver `replay/README.md`).

## Como o baseline foi gerado (reconciliação)

O histórico original de migrations não era reconstruível do zero (issue #4:
duas fundações de billing incompatíveis, fixture com FK para `auth.users` e
migrations remotas fora do Git). Na Fase A (10/12/2026) as migrations foram
reexecutadas num Postgres 16 descartável, com stubs de ambiente estilo
Supabase, e **14 defeitos reais (D1–D14)** foram corrigidos em patches, entre
eles:

- fundação de billing canônica definida como a original de 31/07 (a duplicada
  da "Fase 22" foi neutralizada);
- criação de `private.platform_audit_log` e das 9 tabelas `private.*` de
  Stripe/payouts que nenhuma migration criava;
- **D7** — reconstrução de `private.storefront_submit_order` e suas
  dependências (motor de preço v2 + `normalize_configured_selections` +
  colunas de `products`), lotes **0259/0260**;
- lote **0258** — revoga os grants amplos a `anon` (`TRUNCATE` etc.) em 9
  tabelas (achado C4 da auditoria);
- lote **0261** — revoga `EXECUTE` de `PUBLIC`/`anon` em 29 funções
  `SECURITY DEFINER`, repondo por papel pretendido.

Depois da aplicação remota, os lotes de melhoria entraram no fim da fila, sem
reescrever nada anterior:

- **0262–0268 — Lote A** (catálogo simples, RPCs `backend_*` da família
  Stripe/readiness, correções pós-smoke);
- **0269–0272 — Lote B** (alertas/ofertas do entregador, nota de recusa,
  correção de `array_append` no fulfillment v1, RPC de apoio à issue #2);
- **0273–0275 — Lote C** (intenção de estorno idempotente, suspensão de loja
  casada com a assinatura, auditoria de serviços profissionais);
- **0276–0278 — Lote D** (permissões/equipe da loja, visualizador de
  auditoria do admin, ocorrências nos alertas operacionais);
- **0279–0282 — Lote F** (várias entregas simultâneas, PIN de prova de
  entrega opcional por loja, despacho manual × automático, ganhos do
  entregador por modelo de pagamento);
- **0283–0285 — Lote H** (integração iFood: núcleo Open Delivery, sync de
  status/vínculo, segredo do worker);
- **0286–0289 — Lote J** (billing por uso: permissão, configuração,
  medição por ledger e fechamento mensal).

## Como aplicar

1. Postgres 16 (ou projeto Supabase vazio).
2. Num replay **fora** de um projeto Supabase real, é preciso antes o stub de
   ambiente (papéis `anon`/`authenticated`/`service_role`, schemas
   `auth`/`storage`/`vault`, funções `auth.*`, publication
   `supabase_realtime` e extensões dummy `pg_net`/`pg_cron`) — tudo isso já
   existe em qualquer projeto Supabase de verdade e, por isso, **não** faz
   parte dos lotes. Ver `replay/README.md`.
3. Aplicar os lotes em ordem numérica, um arquivo por vez, com
   `ON_ERROR_STOP=1`. Qualquer erro interrompe: o baseline é íntegro ou não é.

## Prova

- Replay local da Fase A sobre os lotes 0001–0258: **259/259 OK, 0 erros**
  (inclui a linha do stub no log da época).
- Aplicação remota integral no projeto comandiva (10/12/2026): 260/260 lotes
  sem erro na época; os lotes seguintes (0261–0289) foram aplicados um a um
  com verificação e smokes próprios (Lote A: 41/41; Lote B: smokes por fluxo;
  Lote C: 32/32; Lote D: 98/98; Lote F: 43/43; Lote H: 28/28; Lote J: 31/31).
- Replay local integral do baseline versionado (Lote G, 10/12/2026):
  ver o resultado registrado no relatório do Lote G e no log do workflow
  `Migration Replay (baseline)`.
- Os arquivos deste diretório são **byte-idênticos** aos aplicados
  (SHA-256 conferido arquivo a arquivo na criação desta branch).

## Relação com `supabase/migrations/`

As migrations históricas em `supabase/migrations/` **não foram alteradas** —
elas são o registro bruto de como o banco antigo evoluiu. Este baseline é a
forma reconciliada e comprovada desse mesmo histórico. Mudanças novas de
banco devem nascer como **lote novo no fim desta fila** (próximo número:
`0290`), mantendo o MANIFESTO atualizado, até que o fluxo de migrations seja
normalizado.
