-- Lote 1 / achado C4 da auditoria geral (10/12/2026).
--
-- Revoga de `anon` os privilégios amplos concedidos pela migration
-- 20260818154825_restore_hardened_access_controls.sql em 9 tabelas de
-- public. Aquela migration é histórico já aplicado e NÃO é editada;
-- esta migration nova é a correção.
--
-- Veredito por tabela, a partir das policies RLS reais:
--   * category_profiles é a única das 9 com policy para anon
--     (category_profiles_public_read, FOR SELECT TO anon
--     USING (is_active)). Mantém-se SOMENTE o SELECT, que é o que a
--     policy usa; todo o resto é revogado.
--   * As outras 8 tabelas não têm nenhuma policy para anon: revoga-se
--     tudo de anon. Sem policy, o RLS já negava leitura/escrita via
--     Data API, mas TRUNCATE não é filtrado por RLS — o grant era um
--     risco aberto.
--
-- Escopo: esta migration NÃO toca nos grants de `authenticated` dados
-- pela mesma migration de 2026-08-18; a redução daquele papel exige
-- desenho próprio (policies FOR ALL TO authenticated existem em parte
-- destas tabelas) e fica para passo separado do Lote 1.
--
-- Nenhuma linha de negócio é modificada por esta migration.

-- 1) Tabela com policy pública de leitura: mantém apenas SELECT.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.category_profiles FROM anon;

-- 2) Tabelas sem nenhuma policy para anon: revoga tudo de anon.
REVOKE ALL PRIVILEGES ON TABLE public.courier_action_intents FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.delivery_occurrences FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.order_transition_reasons FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.product_variant_option_item_prices FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.store_automation_rules FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.store_marketing_campaigns FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.store_order_realtime_events FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.store_provisioning_intents FROM anon;
