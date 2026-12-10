-- ============================================================================
-- BASELINE PATCH 02 — tabelas private.* do Stripe/payouts que só existiam
-- no banco remoto (nenhuma migration do repo as cria; dezenas apenas as usam)
-- Posição: DEPOIS de 20260819222500 (financial core) e ANTES de
-- 20260819220500/20260819225500 em diante — na prática, imediatamente antes de
-- 20260819220500_remove_mercado_pago_runtime_and_make_stripe_only.sql.
-- Colunas inferidas de TODOS os INSERT/UPDATE/SELECT/%rowtype das migrations
-- (ver fase-a-resultado.md, defeito D6). Tipos por convenção do próprio repo
-- (centavos = integer, metadados = jsonb, carimbos = timestamptz).
-- Idempotente: CREATE TABLE IF NOT EXISTS + ADD COLUMN IF NOT EXISTS.
-- ============================================================================

CREATE TABLE IF NOT EXISTS private.stripe_connect_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL UNIQUE,
  stripe_account_id text NOT NULL UNIQUE,
  country text,
  business_type text,
  details_submitted boolean NOT NULL DEFAULT false,
  charges_enabled boolean NOT NULL DEFAULT false,
  payouts_enabled boolean NOT NULL DEFAULT false,
  transfers_enabled boolean NOT NULL DEFAULT false,
  requirements_currently_due jsonb NOT NULL DEFAULT '[]'::jsonb,
  application_fee_bps integer,
  application_fee_bps_override integer,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS private.stripe_order_payment_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  store_id uuid NOT NULL,
  stripe_payment_intent_id text NOT NULL UNIQUE,
  stripe_account_id text,
  stripe_charge_id text,
  stripe_balance_transaction_id text,
  transfer_group text,
  charge_pattern text,
  amount_cents integer NOT NULL DEFAULT 0,
  refunded_amount_cents integer NOT NULL DEFAULT 0,
  application_fee_amount integer,
  currency text NOT NULL DEFAULT 'BRL',
  status text NOT NULL DEFAULT 'pending',
  last_event_id text,
  last_event_created bigint,
  last_error jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Singleton de prontidão do runtime Stripe (a migration 20260819220500 faz
-- `select * from private.stripe_runtime_readiness where id = true`).
CREATE TABLE IF NOT EXISTS private.stripe_runtime_readiness (
  id boolean PRIMARY KEY DEFAULT true,
  provider_connected boolean NOT NULL DEFAULT false,
  publishable_key_configured boolean NOT NULL DEFAULT false,
  secret_key_configured boolean NOT NULL DEFAULT false,
  webhook_secret_configured boolean NOT NULL DEFAULT false,
  checked_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT stripe_runtime_readiness_singleton CHECK (id)
);
INSERT INTO private.stripe_runtime_readiness (id) VALUES (true)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS private.store_payout_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  idempotency_key text,
  payout_speed text,
  gross_available_cents integer NOT NULL DEFAULT 0,
  payout_fee_bps integer NOT NULL DEFAULT 0,
  payout_fee_cents integer NOT NULL DEFAULT 0,
  net_payout_cents integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'BRL',
  status text NOT NULL DEFAULT 'requested',
  requested_at timestamptz,
  target_release_at timestamptz,
  claimed_at timestamptz,
  last_error text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS private.store_payout_preferences (
  store_id uuid PRIMARY KEY,
  automatic boolean NOT NULL DEFAULT false,
  minimum_payout_cents integer NOT NULL DEFAULT 0,
  payout_speed text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS private.store_settlement_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  order_id uuid,
  payout_request_id uuid REFERENCES private.store_payout_requests(id),
  provider_payment_id text,
  status text NOT NULL DEFAULT 'available',
  gross_amount_cents integer NOT NULL DEFAULT 0,
  merchant_payable_cents integer NOT NULL DEFAULT 0,
  platform_order_fee_cents integer NOT NULL DEFAULT 0,
  stripe_processing_fee_cents integer NOT NULL DEFAULT 0,
  available_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Adendo (iteração de replay): mais duas tabelas private.* só usadas, nunca
-- criadas — stripe_billing_customers (RLS/grants em 20260819225745) e
-- store_payout_transfer_items (índices em 20260822214336).
CREATE TABLE IF NOT EXISTS private.stripe_billing_customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL UNIQUE,
  stripe_customer_id text UNIQUE,
  email text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS private.store_payout_transfer_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  settlement_entry_id uuid REFERENCES private.store_settlement_entries(id),
  payout_request_id uuid REFERENCES private.store_payout_requests(id),
  store_id uuid NOT NULL,
  amount_cents integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Adendo 2 (iteração de replay): private.stripe_webhook_events — só recebe
-- RLS/grants em 20260819225745 (arquivo transacional: a falta dela revertia o
-- arquivo inteiro, inclusive o ADD COLUMN orders.payment_status).
CREATE TABLE IF NOT EXISTS private.stripe_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stripe_event_id text UNIQUE,
  event_type text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
