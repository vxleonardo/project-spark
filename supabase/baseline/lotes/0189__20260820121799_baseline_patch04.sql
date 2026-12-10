-- ============================================================================
-- BASELINE PATCH 04 — colunas que o schema real (types.ts) tem e as
-- migrations nunca adicionam; arquivos posteriores as usam e quebram:
--  * stores.category_profile_id        -> usada em 20260820121800/124500/124600
--  * products: agenda/estoque          -> usadas em 20260822204502 em diante
--    (stock_quantity, max_quantity, low_stock_threshold, available_from/to,
--     available_weekdays, has_variants, is_sold_out)
--  * promotions.is_archived            -> usada em 20260823133800; a migration
--    20260823161000 a adiciona TARDE demais (depois do primeiro uso)
-- Posição: antes de 20260820121800. Idempotente (ADD COLUMN IF NOT EXISTS).
-- ============================================================================
ALTER TABLE public.stores
  ADD COLUMN IF NOT EXISTS category_profile_id uuid REFERENCES public.category_profiles(id);
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS stock_quantity numeric,
  ADD COLUMN IF NOT EXISTS max_quantity integer,
  ADD COLUMN IF NOT EXISTS low_stock_threshold numeric NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS available_from time,
  ADD COLUMN IF NOT EXISTS available_to time,
  ADD COLUMN IF NOT EXISTS available_weekdays smallint[],
  ADD COLUMN IF NOT EXISTS has_variants boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_sold_out boolean NOT NULL DEFAULT false;
ALTER TABLE public.promotions
  ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false;

-- Adendo (iteração de replay): products.unit_cost é usado em 20260823133800
-- mas só adicionado em 20260823152600 — mesmo defeito de sequenciamento.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS unit_cost numeric(12,2);

-- Adendo 2 (iteração de replay): promotions.max_discount_amount — usado em
-- 20260823133800, adicionado só em 20260823161000 (mesmo sequenciamento).
ALTER TABLE public.promotions
  ADD COLUMN IF NOT EXISTS max_discount_amount numeric;
