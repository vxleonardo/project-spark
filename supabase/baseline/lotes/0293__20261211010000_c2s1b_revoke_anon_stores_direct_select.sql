-- Lote C2-S1b (Programa Perfeicao, Ciclo 2) — fecha o acesso direto de
-- `anon` a public.stores concedido pelo lote 0006.
--
-- O lote 0006 (Fase 06) concedeu a `anon`:
--   GRANT SELECT (id, slug, name, status, segment, phone, whatsapp,
--     city, state, timezone, address_line, latitude, longitude,
--     accepts_delivery, accepts_pickup, created_at, updated_at)
--     ON public.stores TO anon;
--   + policy stores_select_public FOR SELECT TO anon USING (status='ativa')
-- ou seja: telefone, WhatsApp e coordenadas exatas de TODAS as lojas
-- ativas legiveis por qualquer visitante nao autenticado via Data API
-- (SELECT direto), sem passar pela projecao publica curada.
--
-- Revisao do estado consolidado (baseline 0001-0291):
--   * O lote 0007 derrubou a policy stores_select_public e fez
--     REVOKE ALL ON ALL TABLES ... FROM anon, reconcedendo SELECT
--     apenas a `authenticated`; nenhum lote posterior (0008-0291)
--     reconcedeu SELECT em stores a `anon` nem recriou policy TO anon
--     na tabela. No replay, portanto, o acesso direto ja nasce fechado.
--   * Este lote e a garantia explicita e idempotente do estado final
--     tambem no banco VIVO (que pode ter drift em relacao ao baseline):
--     revoga o grant de colunas do 0006, qualquer privilegio residual
--     de tabela de `anon` em stores e remove a policy se ela existir.
--
-- Quem le a vitrine de verdade (verificado no codigo):
--   * Servidor: src/lib/storefront.server.ts chama a RPC
--     public.storefront_store(_slug) (SECURITY DEFINER) com cliente
--     service_role — nao depende de grant de `anon`.
--   * Navegador: src/storefront/public-edge.client.ts chama a mesma RPC
--     via Edge Function pediu-backend-api (action "rpc", allowlist
--     storefront_* em src/integrations/supabase/client.server.ts).
--   * Nenhum codigo do repo faz SELECT direto em public.stores como
--     `anon` (os .from("stores") restantes sao de Edge Functions com
--     service_role). `authenticated` e `service_role` NAO sao tocados:
--     a leitura das areas logadas (policy stores_select_view_basic,
--     lote 0059) segue intacta.
--
-- Nenhuma linha de negocio e modificada por este lote.
-- Status: aguardando aplicacao no vivo (agente principal).

-- 1) Revoga o grant de colunas do lote 0006 (idempotente).
REVOKE SELECT (
  id, slug, name, status, segment, phone, whatsapp, city, state,
  timezone, address_line, latitude, longitude, accepts_delivery,
  accepts_pickup, created_at, updated_at
) ON public.stores FROM anon;

-- 2) Revoga qualquer privilegio residual de tabela de `anon` em stores.
REVOKE ALL ON TABLE public.stores FROM anon;

-- 3) Remove a policy publica original se ainda existir no vivo.
DROP POLICY IF EXISTS stores_select_public ON public.stores;
