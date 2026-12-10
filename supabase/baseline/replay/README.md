# Replay integral do baseline (CI)

Objetivo: a cada PR que toque `supabase/baseline/` ou `supabase/migrations/`,
reconstruir o banco do zero num Postgres 16 descartável e falhar se qualquer
lote der erro — é o gate que fecha o critério de CI da issue #4.

## Peças

- `.github/workflows/migration-replay.yml` — o workflow do GitHub Actions
  **ativo** (ativado no Lote G, 10/12/2026, com a permissão Workflows do
  token `comandiva-dev-autonomo`; antes ele vivia aqui como
  `migration-replay.workflow.yml.txt` porque o token da época não tinha essa
  permissão).
- `00-stub-ambiente.sql` — **versionado neste diretório** (também desde o
  Lote G): papéis, schemas `auth`/`storage`/`vault`, funções `auth.*` e
  publication `supabase_realtime`. Num projeto Supabase real esse ambiente
  já existe; o stub só é necessário no replay em Postgres puro.
- `extensions/` — extensões dummy SQL-only `pg_net`/`pg_cron` (4 arquivos
  `.control`/`--1.0.sql`), copiadas pelo workflow para o sharedir do
  Postgres do CI antes do stub; sem elas os lotes 0114/0122/0128
  (`CREATE EXTENSION pg_cron/pg_net`) falham em Postgres puro.

## Ordem de execução do replay

1. Postgres 16 descartável.
2. Extensões dummy `pg_net`/`pg_cron` disponíveis + `CREATE EXTENSION`.
3. `00-stub-ambiente.sql`.
4. Lotes `../lotes/*.sql` em ordem, um por vez, `ON_ERROR_STOP=1`.
5. Sucesso = todos os lotes aplicados, 0 erros.
