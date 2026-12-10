-- ============================================================================
-- BASELINE PATCH 00 — objetos que o histórico remoto tinha e o Git nunca teve
-- Posição: ANTES de todas as migrations (o replay roda isto primeiro).
-- Idempotente: pode ser reaplicado sem erro.
--
-- Evidência: nenhuma das 252 migrations cria public.category_profiles,
-- public.list_active_category_profiles() nem private.platform_audit_log —
-- eles só existiam no banco remoto (criados fora do Git, provavelmente na
-- clonagem `clone_live_*`). A forma de category_profiles abaixo vem de
-- src/integrations/supabase/types.ts (tipos gerados a partir do banco real).
-- ============================================================================

-- 1) public.category_profiles (catálogo de perfis de negócio) ----------------
CREATE TABLE IF NOT EXISTS public.category_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  icon text,
  default_capabilities jsonb NOT NULL DEFAULT '{}'::jsonb,
  product_templates jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.category_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS category_profiles_public_read ON public.category_profiles;
CREATE POLICY category_profiles_public_read ON public.category_profiles
  FOR SELECT TO anon, authenticated USING (is_active);

-- 2) public.list_active_category_profiles() -----------------------------------
-- Assinatura conforme types.ts gerado: Args: never; Returns: Json.
CREATE OR REPLACE FUNCTION public.list_active_category_profiles()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(jsonb_agg(to_jsonb(cp) ORDER BY cp.sort_order, cp.name), '[]'::jsonb)
  FROM public.category_profiles cp
  WHERE cp.is_active
$$;

-- 3) private.platform_audit_log ------------------------------------------------
-- Usado (INSERT) pela Fase 22 e pelo desenho de auditoria da plataforma;
-- a criação não existe em nenhuma migration do repo.
CREATE SCHEMA IF NOT EXISTS private;
CREATE TABLE IF NOT EXISTS private.platform_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.platform_audit_log ENABLE ROW LEVEL SECURITY;
