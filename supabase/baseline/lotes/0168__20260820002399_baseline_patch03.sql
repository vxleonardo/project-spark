-- ============================================================================
-- BASELINE PATCH 03 — public.option_groups: colunas role/configuration
-- Posição: ANTES de 20260820002400 (que faz UPDATE usando og.role e
-- og.configuration) e DEPOIS da criação da tabela (20260731014129).
-- Nenhuma migration adiciona essas colunas; no banco real elas existem
-- (a migration 20260819215200 monta templates com 'role'/'flavor' e a de
-- 20260820002400 lê/escreve `configuration` como jsonb).
-- Idempotente (ADD COLUMN IF NOT EXISTS).
-- ============================================================================
ALTER TABLE public.option_groups
  ADD COLUMN IF NOT EXISTS role text,
  ADD COLUMN IF NOT EXISTS configuration jsonb NOT NULL DEFAULT '{}'::jsonb;

-- product_variants: flavor_parts/max_flavors existem no schema real (types.ts)
-- e são usados por 20260820002400, mas nenhuma migration os adiciona.
ALTER TABLE public.product_variants
  ADD COLUMN IF NOT EXISTS flavor_parts integer,
  ADD COLUMN IF NOT EXISTS max_flavors integer;
