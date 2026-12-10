-- Lote S1 / Onda 2 (Perfeicao) — passo separado do Lote 1 prometido no
-- cabecalho do lote 0258 + defesa em profundidade em private.*.
--
-- 1) Revoga de `authenticated` os privilegios de escrita amplos
-- concedidos pelo lote 0059 (20260818154825_restore_hardened_access_
-- controls.sql) nas mesmas 9 tabelas em que o lote 0258 revogou de
-- `anon`: category_profiles, courier_action_intents,
-- delivery_occurrences, order_transition_reasons,
-- product_variant_option_item_prices, store_automation_rules,
-- store_marketing_campaigns, store_order_realtime_events,
-- store_provisioning_intents.
--
-- Veredito (espelho da analise do 0258, agora para `authenticated`):
--   * SELECT e MANTIDO nas 9: e o que as policies de leitura
--     TO authenticated realmente usam (ex.: category_profiles_
--     authenticated_read, reasons_read_authenticated, pvoip_select_
--     catalog_view, *_member_select, realtime_events_read_own_store,
--     provisioning_intents_admin_read).
--   * INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER sao revogados.
--     TRUNCATE nao e filtrado por RLS: qualquer conta autenticada
--     (cadastro aberto de cliente/entregador) detinha privilegio SQL
--     muito alem do necessario. As policies FOR ALL TO authenticated
--     que restam (category_profiles_admin_manage, store_automation_
--     rules_manager_write, store_marketing_campaigns_manager_write)
--     passam a valer como leitura via Data API; a escrita dessas
--     areas ja acontece pelas RPCs SECURITY DEFINER do backend
--     (familias backend_*/admin_*/ifood_*), que executam como owner
--     da funcao e NAO dependem dos grants da tabela ao papel
--     `authenticated`. `service_role` nao e tocado.
--
-- 2) Habilita RLS em TODAS as tabelas de `private` que ainda nao tem
-- (auditoria Onda 1, P2-1: automation_event_failures,
-- channel_link_secrets, customer_channel_consents,
-- order_refund_intents, outbound_messages, payment_exception_tasks,
-- store_payout_preferences, store_payout_requests,
-- store_payout_transfer_items, store_settlement_entries,
-- store_slug_redirects, usage_billing_charges, usage_billing_config,
-- usage_billing_events). O schema `private` nao e exposto ao
-- PostgREST e os grants ja foram revogados dos papeis do app; o RLS
-- fecha a classe inteira se um grant futuro escapar. ENABLE (sem
-- FORCE): owner e service_role nao sao afetados — mesmo desenho dos
-- lotes 0105/0158 para as tabelas Stripe/WhatsApp.
--
-- Nenhuma linha de negocio e modificada por este lote.

-- 1) Revoga a escrita ampla de `authenticated` nas 9 tabelas do 0059,
-- preservando o SELECT usado pelas policies de leitura.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.category_profiles FROM authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.courier_action_intents FROM authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.delivery_occurrences FROM authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.order_transition_reasons FROM authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.product_variant_option_item_prices FROM authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.store_automation_rules FROM authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.store_marketing_campaigns FROM authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.store_order_realtime_events FROM authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.store_provisioning_intents FROM authenticated;

-- 2) RLS em todas as tabelas de `private` que ainda nao habilitaram.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'private' AND c.relkind = 'r' AND NOT c.relrowsecurity
  LOOP
    EXECUTE format('ALTER TABLE private.%I ENABLE ROW LEVEL SECURITY', r.relname);
  END LOOP;
END $$;
