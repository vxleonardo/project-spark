-- Lote C3-P1 (Programa Perfeicao, Ciclo 3) — adiciona as colunas
-- paid_at / completed_at a private.store_payout_requests.
--
-- Cadeia quebrada (provada no app publicado pelo reteste E2E pos-Ciclo 2,
-- 11/12/2026): a tela Financeiro do lojista chama
--   public.get_my_store_financial_center (lote 0224)
--     -> le x.paid_at e x.completed_at de
--        (select * from private.store_payout_requests ...) x
-- e TODA abertura da tela falha com
--   42703: column x.paid_at does not exist
-- (a pagina renderiza a casca com saldos zerados e o banner
-- "Nao foi possivel carregar o financeiro agora").
--
-- Causa-raiz: private.store_payout_requests foi RECONSTRUIDA por
-- inferencia no lote 0153 (baseline patch 02: "colunas inferidas de
-- TODOS os INSERT/UPDATE/SELECT/%rowtype das migrations") — mas a
-- leitura de paid_at/completed_at so existe no lote 0224, posterior a
-- reconstrucao, e as duas colunas ficaram de fora da tabela. Nenhum
-- lote posterior as adiciona (varredura completa de
-- ALTER TABLE store_payout_requests no baseline: nenhum).
--
-- Correcao minima e fiel ao desenho (nada inventado):
--   * As duas colunas sao timestamptz NULL, exatamente como o lote 0158
--     fez ao adicionar paid_at as projecoes financeiras do Stripe.
--   * O contrato da RPC (lote 0224) e do cliente
--     (src/lib/store-finance.functions.ts: paidAt/completedAt) ja espera
--     esses campos; a UI exibe "Pago em ..." quando paidAt existe.
--   * Nenhum escritor grava as colunas hoje (o worker de repasse dos
--     lotes 0201/0223 so muda status/claimed_at/last_error) — por isso
--     NAO ha backfill: linhas existentes ficam com NULL, que e a
--     verdade (nenhum repasse foi marcado pago por esta tabela).
--     Quem passar a concluir repasses grava nas colunas, sem nova
--     migracao.
--   * Idempotente (ADD COLUMN IF NOT EXISTS): seguro em replay do zero
--     e na aplicacao sobre o banco vivo, sem tocar dados existentes.
--
-- Aguardando aplicacao no vivo (agente principal).

alter table private.store_payout_requests
  add column if not exists paid_at timestamptz,
  add column if not exists completed_at timestamptz;

comment on column private.store_payout_requests.paid_at is
  'Quando o repasse foi pago ao lojista (gravado pelo worker de repasse ao concluir o pagamento). NULL enquanto nao pago.';
comment on column private.store_payout_requests.completed_at is
  'Quando o ciclo do repasse foi concluido. NULL enquanto o repasse nao terminou.';
