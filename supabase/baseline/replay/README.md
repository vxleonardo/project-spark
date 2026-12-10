# Replay integral do baseline (CI)

Objetivo: a cada PR que toque `supabase/baseline/` ou `supabase/migrations/`,
reconstruir o banco do zero num Postgres 16 descartável e falhar se qualquer
lote der erro — é o gate que fecha o critério de CI da issue #4.

## Peças

- `migration-replay.workflow.yml.txt` — o workflow do GitHub Actions pronto.
  Ele está como `.txt` porque o token usado para versionar este baseline não
  tinha a permissão **Workflows**; para ativar, basta renomear o conteúdo para
  `.github/workflows/migration-replay.yml` num commit feito com uma
  credencial que tenha essa permissão.

## O que falta versionar aqui

O replay fora de um projeto Supabase real precisa, antes dos lotes, do
**stub de ambiente** (`00-stub-ambiente.sql`: papéis, schemas
`auth`/`storage`/`vault`, funções `auth.*`, publication `supabase_realtime` e
extensões dummy `pg_net`/`pg_cron`). Esse arquivo e os scripts de replay da
Fase A vivem hoje apenas na pasta de auditoria do workspace
(`project-spark-auditoria/recriacao/`) e **ainda não foram copiados para este
diretório** — é o passo que falta para o workflow rodar de ponta a ponta.
Enquanto isso, o workflow referencia o stub pelo caminho
`supabase/baseline/replay/00-stub-ambiente.sql`.

## Ordem de execução do replay

1. Postgres 16 descartável.
2. Extensões dummy `pg_net`/`pg_cron` disponíveis + `CREATE EXTENSION`.
3. `00-stub-ambiente.sql`.
4. Lotes `../lotes/*.sql` em ordem, um por vez, `ON_ERROR_STOP=1`.
5. Sucesso = todos os lotes aplicados, 0 erros.
