-- ============================================================================
-- BASELINE PATCH 06 — reaplica os REVOKEs de 20260823134500 no ponto certo
-- Posição: DEPOIS de 20260823161000 (que cria public.create_catalog_promotion).
-- A migration original revogava funções que ainda não existiam na fila
-- (defeito de sequenciamento). Aqui os revokes rodam quando elas já existem.
-- ============================================================================
REVOKE EXECUTE ON FUNCTION public.create_catalog_promotion(uuid,text,text,public.promotion_type,numeric,numeric,uuid,uuid,timestamptz,timestamptz,boolean) FROM authenticated;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
             WHERE n.nspname='public' AND p.proname='set_catalog_promotion_active') THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.set_catalog_promotion_active(uuid,uuid,boolean,timestamptz) FROM authenticated';
  END IF;
END $$;
