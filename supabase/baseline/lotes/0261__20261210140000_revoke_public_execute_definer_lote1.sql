-- Lote 0261 — Correcao do achado 4/4b da verificacao pos-aplicacao (10/12/2026).
--
-- 29 funcoes SECURITY DEFINER ficaram executaveis por `anon` via o grant
-- padrao do Postgres a PUBLIC na criacao da funcao, que nenhuma migration do
-- baseline revogava. Esta migration fecha cada uma conforme o chamador real,
-- levantado no repo (src/, supabase/functions/), no baseline e no catalogo do
-- banco aplicado (pg_proc/pg_trigger/cron.job):
--
--   A) Funcoes de trigger (returns trigger): EXECUTE fica so com o owner.
--      O disparo de trigger NAO exige EXECUTE do papel que executa o DML
--      (provado em transacao descartavel antes desta correcao: INSERT como
--      anon disparou trigger cuja funcao estava revogada de todos).
--   B) Helpers internos private.* chamados apenas por outras funcoes
--      SECURITY DEFINER (que executam como owner), por triggers ou por job
--      de cron (que roda como postgres): EXECUTE so com o owner.
--   C) RPCs private.* de usuario logado (alertas de entregador/loja):
--      authenticated + service_role (padrao do lote 0197 do baseline).
--   D) RPCs public.* de backend (Edge Functions com cliente service_role,
--      familia backend_*/billing_*): service_role apenas (padrao das
--      migrations backend_claim_* do repo).
--   E) RPCs public.* de usuario logado (browser/server fn com sessao):
--      authenticated + service_role (padrao dos lotes 0080/0091/0197).
--
-- NENHUMA das 29 e chamada pelo storefront anonimo: o checkout publico passa
-- pelos wrappers public.storefront_* (EXECUTE ja restrito a service_role,
-- verificado no item 7b) e a leitura publica de catalogo usa a policy
-- anon SELECT em category_profiles (tabela), nao estas funcoes.
-- Resultado: ZERO excecoes mantidas para anon neste lote.

-- ---------------------------------------------------------------------------
-- A) Funcoes de trigger — owner apenas
-- ---------------------------------------------------------------------------
revoke all on function private.apply_default_store_banner_for_profile() from public, anon, authenticated, service_role;
revoke all on function private.capture_store_slug_redirect() from public, anon, authenticated, service_role;
revoke all on function private.customer_address_smart_delivery_trigger() from public, anon, authenticated, service_role;
revoke all on function private.delivery_smart_route_job_trigger() from public, anon, authenticated, service_role;
revoke all on function private.initialize_customer_growth_state() from public, anon, authenticated, service_role;
revoke all on function private.record_other_profile_demand_from_store() from public, anon, authenticated, service_role;
revoke all on function private.reserve_product_inventory_from_order_item() from public, anon, authenticated, service_role;
revoke all on function private.resolve_store_profile_marker() from public, anon, authenticated, service_role;
revoke all on function private.sync_customer_growth_state_from_order() from public, anon, authenticated, service_role;
revoke all on function private.sync_late_payment_exception_task() from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- B) Helpers internos private.* — owner apenas
--    current_store_id: chamado por private.get_my_store_operational_alerts (DEFINER)
--    delivery_route_mode: chamadores DEFINER + public.backend_get_smart_delivery_job_context (DEFINER)
--    enqueue_smart_delivery_job / queue_*: chamados por funcoes DEFINER e triggers
--    prepare_smart_delivery_jobs: chamado pelo cron comandiva-smart-delivery-worker (postgres)
--    queue_customer_address_geocode: tambem chamado por public.storefront_submit_order (DEFINER)
--    require_delivery_report_store(uuid): chamado pelos RPCs public.* de relatorio (todos DEFINER)
--    require_growth_access: chamado por 18 RPCs public.* de growth/whatsapp (DEFINER)
--    get_report_period_limits: nenhum chamador no repo/baseline; helper interno de relatorios
-- ---------------------------------------------------------------------------
revoke all on function private.current_store_id() from public, anon, authenticated, service_role;
revoke all on function private.delivery_route_mode(uuid) from public, anon, authenticated, service_role;
revoke all on function private.enqueue_smart_delivery_job(uuid, text, uuid, uuid, integer, text, jsonb) from public, anon, authenticated, service_role;
revoke all on function private.get_report_period_limits(uuid, text, date, date) from public, anon, authenticated, service_role;
revoke all on function private.prepare_smart_delivery_jobs(integer) from public, anon, authenticated, service_role;
revoke all on function private.queue_customer_address_geocode(uuid) from public, anon, authenticated, service_role;
revoke all on function private.queue_delivery_google_route(uuid) from public, anon, authenticated, service_role;
revoke all on function private.require_delivery_report_store(uuid) from public, anon, authenticated, service_role;
revoke all on function private.require_growth_access(uuid) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- C) RPCs private.* de usuario logado — authenticated + service_role
--    get_my_courier_alerts: src/notifications/courier/CourierAlerts.tsx (rpc com sessao do entregador)
--    get_my_store_operational_alerts: implementacao da RPC publica de alertas da loja
-- ---------------------------------------------------------------------------
revoke all on function private.get_my_courier_alerts() from public, anon;
grant execute on function private.get_my_courier_alerts() to authenticated, service_role;
revoke all on function private.get_my_store_operational_alerts() from public, anon;
grant execute on function private.get_my_store_operational_alerts() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- D) RPCs public.* de backend — service_role apenas
--    backend_claim_due_payout_request: familia backend_claim_* (worker de payout via Edge, service_role)
--    billing_begin_addon_checkout / billing_get_addon_price_sync_context /
--    billing_upsert_addon_provider_price_ref: supabase/functions/comandiva-stripe via admin() (service_role)
--    billing_complete_addon_checkout_provider_create: mesma familia; o overload
--      anterior ja era service_role-only (lote 0118)
-- ---------------------------------------------------------------------------
revoke all on function public.backend_claim_due_payout_request() from public, anon, authenticated;
grant execute on function public.backend_claim_due_payout_request() to service_role;
revoke all on function public.billing_begin_addon_checkout(uuid, uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.billing_begin_addon_checkout(uuid, uuid, text, text, text, text) to service_role;
revoke all on function public.billing_complete_addon_checkout_provider_create(uuid, uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.billing_complete_addon_checkout_provider_create(uuid, uuid, text, text, text, text) to service_role;
revoke all on function public.billing_get_addon_price_sync_context(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.billing_get_addon_price_sync_context(uuid, uuid, text) to service_role;
revoke all on function public.billing_upsert_addon_provider_price_ref(uuid, uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.billing_upsert_addon_provider_price_ref(uuid, uuid, text, text, text, jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- E) RPCs public.* de usuario logado — authenticated + service_role
--    get_my_store_stripe_connect_status: server fn com requireSupabaseAuth
--      (src/lib/stripe-connect.functions.ts) — cliente com o JWT do usuario
--    get_store_category_profile / update_product_engine_profile: cliente
--      browser em area logada da loja (src/catalog/product-templates.ts,
--      rota /app/loja/cardapio/produtos/novo); update tambem e chamado por
--      public.create_product_from_template (DEFINER)
-- ---------------------------------------------------------------------------
revoke all on function public.get_my_store_stripe_connect_status(uuid) from public, anon;
grant execute on function public.get_my_store_stripe_connect_status(uuid) to authenticated, service_role;
revoke all on function public.get_store_category_profile(uuid) from public, anon;
grant execute on function public.get_store_category_profile(uuid) to authenticated, service_role;
revoke all on function public.update_product_engine_profile(uuid, uuid, text, jsonb, jsonb) from public, anon;
grant execute on function public.update_product_engine_profile(uuid, uuid, text, jsonb, jsonb) to authenticated, service_role;
