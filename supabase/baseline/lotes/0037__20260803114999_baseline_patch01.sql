-- ============================================================================
-- BASELINE PATCH 01 — private.current_store_id()
-- Posição: DEPOIS de 20260731014129 (que cria public.user_roles) e ANTES de
-- 20260803130000 (Fase 20, que chama a função em 4 lugares).
-- A função é citada desde a Fase 20 ("Assume função existente da Fase 06/07")
-- mas nenhuma migration a cria. O desenho abaixo segue o padrão irmão já
-- existente no repo, private.current_courier_store_id() (20260731021956):
-- resolve a loja a partir dos papéis ativos do usuário autenticado.
-- Idempotente (CREATE OR REPLACE).
-- ============================================================================
CREATE OR REPLACE FUNCTION private.current_store_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT r.store_id
  FROM public.user_roles r
  WHERE r.user_id = auth.uid()
    AND r.is_active
    AND r.store_id IS NOT NULL
  LIMIT 1
$$;
