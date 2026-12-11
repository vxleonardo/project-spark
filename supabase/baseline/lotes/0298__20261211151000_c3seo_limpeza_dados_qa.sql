-- Lote C3-SEO-LIMPEZA-QA (Programa Perfeicao, Ciclo 3) — remove TODOS os
-- artefatos de QA/E2E criados no banco VIVO pelos testes do agente
-- principal, arquivando tudo antes em schema de backup proprio.
--
-- Aplicacao no banco VIVO e do agente principal (com smoke pos-lote).
-- Lote 0298 (baseline) — Programa Perfeicao, Ciclo 3 (missao SEO/arrumacao).
--
-- O QUE E QA (identidade EXATA — nada fora desta lista e tocado):
--   * Loja: public.stores id 11111111-1111-4111-8111-111111111111
--     E slug 'qa-ranks' E nome 'Loja QA Ranks' (script contas-qa.sql).
--   * Lojista: auth.users qa.lojista@comandiva.app
--     (uuid de criacao 22222222-2222-4222-8222-222222222222),
--     papel 'proprietario' na loja QA.
--   * Entregador 1: identificador 'qa.entregador' (courier_auth_identities),
--     auth.users e9c78af6fd29c1b4ee5bda4127815a95@courier.pediuaqui.internal
--     (= sha256('pediu-aqui:courier:qa.entregador')[0:32], formula de
--     src/auth/courierIdentifier.ts), couriers 44444444-4444-4444-8444-
--     444444444444, nome 'QA Entregador'.
--   * Entregador 2 (reteste pos-Ciclo 2): identificador 'qa.reteste',
--     auth.users 9595a826cc551d050ca1503ccf1fc349@courier.pediuaqui.internal
--     (mesma formula), couriers 3c81172f-4385-48a1-aa5c-3ae550a55215,
--     nome 'QA Reteste'.
--   * Catalogo semeado: categoria 55555555-5555-4555-8555-555555555555
--     ('QA - Lanches'), produtos 66666666-6666-4666-8666-666666666666
--     ('QA - Lanche Teste') e 77777777-7777-4777-8777-777777777777
--     ('QA - Bebida Teste').
--   * Artefatos dos E2Es (dentro da loja QA, morrem com ela):
--     categoria 'QA E2E 1012 Lanches', grupo 'QA E2E 1012 Extras' +
--     itens 'Borda recheada QA'/'Queijo extra QA', produto
--     'QA Reteste Produto' db219709-6db5-4a3b-a6fa-be337bf0e690,
--     pedido #1 43a0f01a-c644-4bd4-8c4e-80ed66bb54d4 e
--     pedido #2 949ac312-41ca-4a9f-a75e-8b87b7819548.
--
-- O QUE NUNCA E TOCADO:
--   * O admin da plataforma (leo.cnunes@hotmail.com) e qualquer usuario,
--     loja ou linha fora das identidades exatas acima. O bloco de guardas
--     (secao 0) ABORTA a transacao se slug/id divergirem ou se algum
--     e-mail QA resolver para fora do conjunto esperado.
--   * public.audit_logs e private.platform_audit_log: NAO sao deletados
--     (trilha de auditoria — ver decisao no fim do cabecalho). As linhas
--     ligadas a loja/usuarios QA sao apenas ARQUIVADAS no backup
--     (audit_logs perde o store_id por ON DELETE SET NULL, desenho do
--     lote 0002; platform_audit_log nem tem coluna de loja).
--
-- ESTRATEGIA (mapa completo em mapa-fks.md, mesma pasta do rascunho):
--   * 76 tabelas tem FK -> public.stores ON DELETE CASCADE com coluna
--     store_id: o DELETE da loja as limpa em cascata (inclui orders,
--     order_items, deliveries, products, categories, couriers,
--     courier_auth_identities, user_roles da loja, store_subscriptions).
--   * 7 tabelas private.* do lote 0153 (reconstruidas) tem store_id SEM
--     FK nenhuma: deletadas explicitamente ANTES da loja, na ordem
--     transfer_items -> settlement_entries -> payout_requests (as FKs
--     internas entre elas nao tem cascade).
--   * 5 tabelas referenciam stores com ON DELETE SET NULL: audit_logs
--     (preservada, por decisao), external_order_events,
--     store_provisioning_intents, private.financial_journals e
--     private.financial_ledger_entries (owner_store_id) — as 4
--     operacionais/financeiras sao deletadas explicitamente antes.
--   * user_profiles e user_roles.user_id NAO tem FK para auth.users
--     (lote 0001): deletados explicitamente pelos ids QA.
--   * private.addon_checkout_attempts.actor_user_id referencia
--     auth.users ON DELETE RESTRICT: tentativas do lojista QA sao
--     deletadas (por store_id, via cascata da loja, e por actor_user_id
--     por seguranca) ANTES do DELETE em auth.users.
--   * auth.users QA deletados por ULTIMO: no Supabase real,
--     auth.identities/auth.sessions caem por CASCADE do schema auth;
--     courier_auth_identities.auth_user_id tambem e CASCADE (lote 0005),
--     mas a linha ja tera ido com a loja.
--   * Nenhum lote anterior do baseline deleta de auth.users (o precedente
--     de limpeza e o lote 0048, que deletou a loja 'mercado-debug-1' por
--     slug + user_profiles por id, sem tocar auth).
--
-- AUTOPROTECAO: antes de qualquer DELETE, TODAS as linhas QA sao
-- copiadas para o schema backup_qa_20261211 (CREATE TABLE ... (LIKE ...)
-- — LIKE nao copia FK nem PK, entao as tabelas de backup nunca bloqueiam
-- a delecao). Rodar ANTES, fora do banco, o script companheiro
-- backup-qa-pre-limpeza.sql (exporta CSVs via psql \copy).
--
-- IDEMPOTENCIA / REPLAY: tudo numa transacao; em banco vazio (replay
-- local do baseline) as guardas nao encontram nada, os INSERTs copiam 0
-- linhas e os DELETEs afetam 0 linhas — o lote termina sem erro.
-- Reaplicar depois da limpeza tambem e no-op.

begin;

-- =====================================================================
-- 0) GUARDAS — aborta se qualquer identidade QA estiver divergente
-- =====================================================================
do $$
begin
  if exists (select 1 from public.stores
              where slug = 'qa-ranks'
                and id <> '11111111-1111-4111-8111-111111111111'::uuid)
     or exists (select 1 from public.stores
              where id = '11111111-1111-4111-8111-111111111111'::uuid
                and slug <> 'qa-ranks') then
    raise exception 'LIMPEZA QA ABORTADA: slug qa-ranks e uuid 11111111 divergem no banco vivo.';
  end if;

  if exists (select 1 from auth.users
              where lower(email) = 'leo.cnunes@hotmail.com'
                and (lower(email) in (
                       'qa.lojista@comandiva.app',
                       'e9c78af6fd29c1b4ee5bda4127815a95@courier.pediuaqui.internal',
                       '9595a826cc551d050ca1503ccf1fc349@courier.pediuaqui.internal')
                     or id in ('22222222-2222-4222-8222-222222222222'::uuid,
                               '33333333-3333-4333-8333-333333333333'::uuid))) then
    raise exception 'LIMPEZA QA ABORTADA: o admin da plataforma caiu no conjunto QA.';
  end if;

  if exists (select 1 from public.courier_auth_identities
              where login_identifier in ('qa.entregador', 'qa.reteste')
                and store_id <> '11111111-1111-4111-8111-111111111111'::uuid) then
    raise exception 'LIMPEZA QA ABORTADA: identificador de entregador QA vinculado a outra loja.';
  end if;
end $$;

-- =====================================================================
-- 1) BACKUP INTERNO — schema backup_qa_20261211 (antes de deletar)
-- =====================================================================
create schema if not exists backup_qa_20261211;

-- 1a) A propria loja e os usuarios QA
create table if not exists backup_qa_20261211.public_stores (like public.stores);
insert into backup_qa_20261211.public_stores
  select * from public.stores
   where id = '11111111-1111-4111-8111-111111111111'::uuid and slug = 'qa-ranks';

create table if not exists backup_qa_20261211.auth_users (like auth.users);
insert into backup_qa_20261211.auth_users
  select * from auth.users where lower(email) in (
    'qa.lojista@comandiva.app',
    'e9c78af6fd29c1b4ee5bda4127815a95@courier.pediuaqui.internal',
    '9595a826cc551d050ca1503ccf1fc349@courier.pediuaqui.internal'
  );

create table if not exists backup_qa_20261211.auth_identities (like auth.identities);
insert into backup_qa_20261211.auth_identities
  select * from auth.identities where user_id in ((select id from auth.users where lower(email) in (
    'qa.lojista@comandiva.app',
    'e9c78af6fd29c1b4ee5bda4127815a95@courier.pediuaqui.internal',
    '9595a826cc551d050ca1503ccf1fc349@courier.pediuaqui.internal'
  )
     union
    select auth_user_id from public.courier_auth_identities
     where login_identifier in ('qa.entregador', 'qa.reteste')));

create table if not exists backup_qa_20261211.public_user_profiles (like public.user_profiles);
insert into backup_qa_20261211.public_user_profiles
  select * from public.user_profiles where id in ((select id from auth.users where lower(email) in (
    'qa.lojista@comandiva.app',
    'e9c78af6fd29c1b4ee5bda4127815a95@courier.pediuaqui.internal',
    '9595a826cc551d050ca1503ccf1fc349@courier.pediuaqui.internal'
  )
     union
    select auth_user_id from public.courier_auth_identities
     where login_identifier in ('qa.entregador', 'qa.reteste')));

create table if not exists backup_qa_20261211.public_user_roles (like public.user_roles);
insert into backup_qa_20261211.public_user_roles
  select * from public.user_roles
   where store_id = '11111111-1111-4111-8111-111111111111'::uuid or user_id in ((select id from auth.users where lower(email) in (
    'qa.lojista@comandiva.app',
    'e9c78af6fd29c1b4ee5bda4127815a95@courier.pediuaqui.internal',
    '9595a826cc551d050ca1503ccf1fc349@courier.pediuaqui.internal'
  )
     union
    select auth_user_id from public.courier_auth_identities
     where login_identifier in ('qa.entregador', 'qa.reteste')));

-- 1b) Auditoria ligada a QA (arquiva; NAO deleta — ver cabecalho)
create table if not exists backup_qa_20261211.public_audit_logs (like public.audit_logs);
insert into backup_qa_20261211.public_audit_logs
  select * from public.audit_logs
   where store_id = '11111111-1111-4111-8111-111111111111'::uuid or actor_user_id in ((select id from auth.users where lower(email) in (
    'qa.lojista@comandiva.app',
    'e9c78af6fd29c1b4ee5bda4127815a95@courier.pediuaqui.internal',
    '9595a826cc551d050ca1503ccf1fc349@courier.pediuaqui.internal'
  )
     union
    select auth_user_id from public.courier_auth_identities
     where login_identifier in ('qa.entregador', 'qa.reteste')));

-- 1c) Tabelas private.* SEM FK para stores (delecao explicita na secao 3)
create table if not exists backup_qa_20261211.private_store_payout_transfer_items (like private.store_payout_transfer_items);
insert into backup_qa_20261211.private_store_payout_transfer_items
  select * from private.store_payout_transfer_items where store_id = '11111111-1111-4111-8111-111111111111'::uuid;

create table if not exists backup_qa_20261211.private_store_settlement_entries (like private.store_settlement_entries);
insert into backup_qa_20261211.private_store_settlement_entries
  select * from private.store_settlement_entries where store_id = '11111111-1111-4111-8111-111111111111'::uuid;

create table if not exists backup_qa_20261211.private_store_payout_requests (like private.store_payout_requests);
insert into backup_qa_20261211.private_store_payout_requests
  select * from private.store_payout_requests where store_id = '11111111-1111-4111-8111-111111111111'::uuid;

create table if not exists backup_qa_20261211.private_store_payout_preferences (like private.store_payout_preferences);
insert into backup_qa_20261211.private_store_payout_preferences
  select * from private.store_payout_preferences where store_id = '11111111-1111-4111-8111-111111111111'::uuid;

create table if not exists backup_qa_20261211.private_stripe_order_payment_intents (like private.stripe_order_payment_intents);
insert into backup_qa_20261211.private_stripe_order_payment_intents
  select * from private.stripe_order_payment_intents where store_id = '11111111-1111-4111-8111-111111111111'::uuid;

create table if not exists backup_qa_20261211.private_stripe_connect_accounts (like private.stripe_connect_accounts);
insert into backup_qa_20261211.private_stripe_connect_accounts
  select * from private.stripe_connect_accounts where store_id = '11111111-1111-4111-8111-111111111111'::uuid;

create table if not exists backup_qa_20261211.private_stripe_billing_customers (like private.stripe_billing_customers);
insert into backup_qa_20261211.private_stripe_billing_customers
  select * from private.stripe_billing_customers where store_id = '11111111-1111-4111-8111-111111111111'::uuid;

-- 1d) Tabelas com FK -> stores ON DELETE SET NULL (delecao explicita,
--     exceto audit_logs, ja arquivada em 1b e preservada)
create table if not exists backup_qa_20261211.public_external_order_events (like public.external_order_events);
insert into backup_qa_20261211.public_external_order_events
  select * from public.external_order_events where store_id = '11111111-1111-4111-8111-111111111111'::uuid;

create table if not exists backup_qa_20261211.public_store_provisioning_intents (like public.store_provisioning_intents);
insert into backup_qa_20261211.public_store_provisioning_intents
  select * from public.store_provisioning_intents where store_id = '11111111-1111-4111-8111-111111111111'::uuid;

create table if not exists backup_qa_20261211.private_financial_journals (like private.financial_journals);
insert into backup_qa_20261211.private_financial_journals
  select * from private.financial_journals where store_id = '11111111-1111-4111-8111-111111111111'::uuid;

create table if not exists backup_qa_20261211.private_financial_ledger_entries (like private.financial_ledger_entries);
insert into backup_qa_20261211.private_financial_ledger_entries
  select * from private.financial_ledger_entries where owner_store_id = '11111111-1111-4111-8111-111111111111'::uuid;

-- 1e) Filhas indiretas sem store_id proprio
create table if not exists backup_qa_20261211.private_channel_link_secrets (like private.channel_link_secrets);
insert into backup_qa_20261211.private_channel_link_secrets
  select * from private.channel_link_secrets
   where link_id in (select id from public.store_channel_links where store_id = '11111111-1111-4111-8111-111111111111'::uuid);

create table if not exists backup_qa_20261211.private_automation_job_attempts (like private.automation_job_attempts);
insert into backup_qa_20261211.private_automation_job_attempts
  select * from private.automation_job_attempts
   where job_id in (select id from private.automation_jobs where store_id = '11111111-1111-4111-8111-111111111111'::uuid);

-- 1f) As 76 tabelas com FK -> stores ON DELETE CASCADE (por store_id)
create table if not exists backup_qa_20261211.private_addon_checkout_attempts (like private.addon_checkout_attempts);
insert into backup_qa_20261211.private_addon_checkout_attempts select * from private.addon_checkout_attempts where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_automation_event_failures (like private.automation_event_failures);
insert into backup_qa_20261211.private_automation_event_failures select * from private.automation_event_failures where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_automation_jobs (like private.automation_jobs);
insert into backup_qa_20261211.private_automation_jobs select * from private.automation_jobs where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_crm_segment_scan_runs (like private.crm_segment_scan_runs);
insert into backup_qa_20261211.private_crm_segment_scan_runs select * from private.crm_segment_scan_runs where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_customer_channel_consents (like private.customer_channel_consents);
insert into backup_qa_20261211.private_customer_channel_consents select * from private.customer_channel_consents where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_customer_growth_states (like private.customer_growth_states);
insert into backup_qa_20261211.private_customer_growth_states select * from private.customer_growth_states where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_customer_growth_transitions (like private.customer_growth_transitions);
insert into backup_qa_20261211.private_customer_growth_transitions select * from private.customer_growth_transitions where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_email_suppressions (like private.email_suppressions);
insert into backup_qa_20261211.private_email_suppressions select * from private.email_suppressions where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_integration_provider_accounts (like private.integration_provider_accounts);
insert into backup_qa_20261211.private_integration_provider_accounts select * from private.integration_provider_accounts where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_integration_usage_counters (like private.integration_usage_counters);
insert into backup_qa_20261211.private_integration_usage_counters select * from private.integration_usage_counters where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_integration_usage_events (like private.integration_usage_events);
insert into backup_qa_20261211.private_integration_usage_events select * from private.integration_usage_events where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_integration_usage_limits (like private.integration_usage_limits);
insert into backup_qa_20261211.private_integration_usage_limits select * from private.integration_usage_limits where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_order_refund_intents (like private.order_refund_intents);
insert into backup_qa_20261211.private_order_refund_intents select * from private.order_refund_intents where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_outbound_emails (like private.outbound_emails);
insert into backup_qa_20261211.private_outbound_emails select * from private.outbound_emails where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_outbound_messages (like private.outbound_messages);
insert into backup_qa_20261211.private_outbound_messages select * from private.outbound_messages where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_outbound_push_messages (like private.outbound_push_messages);
insert into backup_qa_20261211.private_outbound_push_messages select * from private.outbound_push_messages where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_payment_exception_tasks (like private.payment_exception_tasks);
insert into backup_qa_20261211.private_payment_exception_tasks select * from private.payment_exception_tasks where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_plan_checkout_attempts (like private.plan_checkout_attempts);
insert into backup_qa_20261211.private_plan_checkout_attempts select * from private.plan_checkout_attempts where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_route_estimate_cache (like private.route_estimate_cache);
insert into backup_qa_20261211.private_route_estimate_cache select * from private.route_estimate_cache where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_smart_delivery_jobs (like private.smart_delivery_jobs);
insert into backup_qa_20261211.private_smart_delivery_jobs select * from private.smart_delivery_jobs where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_smart_delivery_store_controls (like private.smart_delivery_store_controls);
insert into backup_qa_20261211.private_smart_delivery_store_controls select * from private.smart_delivery_store_controls where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_store_slug_redirects (like private.store_slug_redirects);
insert into backup_qa_20261211.private_store_slug_redirects select * from private.store_slug_redirects where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_usage_billing_charges (like private.usage_billing_charges);
insert into backup_qa_20261211.private_usage_billing_charges select * from private.usage_billing_charges where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_usage_billing_events (like private.usage_billing_events);
insert into backup_qa_20261211.private_usage_billing_events select * from private.usage_billing_events where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_whatsapp_onboarding_sessions (like private.whatsapp_onboarding_sessions);
insert into backup_qa_20261211.private_whatsapp_onboarding_sessions select * from private.whatsapp_onboarding_sessions where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.private_whatsapp_provisioning_requests (like private.whatsapp_provisioning_requests);
insert into backup_qa_20261211.private_whatsapp_provisioning_requests select * from private.whatsapp_provisioning_requests where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_addon_subscription_payments (like public.addon_subscription_payments);
insert into backup_qa_20261211.public_addon_subscription_payments select * from public.addon_subscription_payments where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_categories (like public.categories);
insert into backup_qa_20261211.public_categories select * from public.categories where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_combo_items (like public.combo_items);
insert into backup_qa_20261211.public_combo_items select * from public.combo_items where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_combos (like public.combos);
insert into backup_qa_20261211.public_combos select * from public.combos where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_courier_action_intents (like public.courier_action_intents);
insert into backup_qa_20261211.public_courier_action_intents select * from public.courier_action_intents where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_courier_auth_identities (like public.courier_auth_identities);
insert into backup_qa_20261211.public_courier_auth_identities select * from public.courier_auth_identities where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_courier_provisioning_intents (like public.courier_provisioning_intents);
insert into backup_qa_20261211.public_courier_provisioning_intents select * from public.courier_provisioning_intents where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_couriers (like public.couriers);
insert into backup_qa_20261211.public_couriers select * from public.couriers where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_customer_addresses (like public.customer_addresses);
insert into backup_qa_20261211.public_customer_addresses select * from public.customer_addresses where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_customers (like public.customers);
insert into backup_qa_20261211.public_customers select * from public.customers where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_deliveries (like public.deliveries);
insert into backup_qa_20261211.public_deliveries select * from public.deliveries where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_delivery_events (like public.delivery_events);
insert into backup_qa_20261211.public_delivery_events select * from public.delivery_events where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_delivery_occurrences (like public.delivery_occurrences);
insert into backup_qa_20261211.public_delivery_occurrences select * from public.delivery_occurrences where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_device_push_tokens (like public.device_push_tokens);
insert into backup_qa_20261211.public_device_push_tokens select * from public.device_push_tokens where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_external_order_status_sync (like public.external_order_status_sync);
insert into backup_qa_20261211.public_external_order_status_sync select * from public.external_order_status_sync where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_external_orders (like public.external_orders);
insert into backup_qa_20261211.public_external_orders select * from public.external_orders where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_neighborhoods (like public.neighborhoods);
insert into backup_qa_20261211.public_neighborhoods select * from public.neighborhoods where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_option_groups (like public.option_groups);
insert into backup_qa_20261211.public_option_groups select * from public.option_groups where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_option_items (like public.option_items);
insert into backup_qa_20261211.public_option_items select * from public.option_items where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_order_item_options (like public.order_item_options);
insert into backup_qa_20261211.public_order_item_options select * from public.order_item_options where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_order_items (like public.order_items);
insert into backup_qa_20261211.public_order_items select * from public.order_items where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_order_status_history (like public.order_status_history);
insert into backup_qa_20261211.public_order_status_history select * from public.order_status_history where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_orders (like public.orders);
insert into backup_qa_20261211.public_orders select * from public.orders where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_payment_methods (like public.payment_methods);
insert into backup_qa_20261211.public_payment_methods select * from public.payment_methods where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_product_category_placements (like public.product_category_placements);
insert into backup_qa_20261211.public_product_category_placements select * from public.product_category_placements where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_product_option_groups (like public.product_option_groups);
insert into backup_qa_20261211.public_product_option_groups select * from public.product_option_groups where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_product_variant_group_rules (like public.product_variant_group_rules);
insert into backup_qa_20261211.public_product_variant_group_rules select * from public.product_variant_group_rules where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_product_variant_option_item_prices (like public.product_variant_option_item_prices);
insert into backup_qa_20261211.public_product_variant_option_item_prices select * from public.product_variant_option_item_prices where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_product_variants (like public.product_variants);
insert into backup_qa_20261211.public_product_variants select * from public.product_variants where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_products (like public.products);
insert into backup_qa_20261211.public_products select * from public.products where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_professional_service_orders (like public.professional_service_orders);
insert into backup_qa_20261211.public_professional_service_orders select * from public.professional_service_orders where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_promotions (like public.promotions);
insert into backup_qa_20261211.public_promotions select * from public.promotions where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_store_addon_subscriptions (like public.store_addon_subscriptions);
insert into backup_qa_20261211.public_store_addon_subscriptions select * from public.store_addon_subscriptions where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_store_automation_rules (like public.store_automation_rules);
insert into backup_qa_20261211.public_store_automation_rules select * from public.store_automation_rules where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_store_channel_links (like public.store_channel_links);
insert into backup_qa_20261211.public_store_channel_links select * from public.store_channel_links where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_store_delivery_pricing_settings (like public.store_delivery_pricing_settings);
insert into backup_qa_20261211.public_store_delivery_pricing_settings select * from public.store_delivery_pricing_settings where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_store_delivery_radius_bands (like public.store_delivery_radius_bands);
insert into backup_qa_20261211.public_store_delivery_radius_bands select * from public.store_delivery_radius_bands where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_store_entitlements (like public.store_entitlements);
insert into backup_qa_20261211.public_store_entitlements select * from public.store_entitlements where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_store_hours (like public.store_hours);
insert into backup_qa_20261211.public_store_hours select * from public.store_hours where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_store_marketing_campaigns (like public.store_marketing_campaigns);
insert into backup_qa_20261211.public_store_marketing_campaigns select * from public.store_marketing_campaigns where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_store_message_templates (like public.store_message_templates);
insert into backup_qa_20261211.public_store_message_templates select * from public.store_message_templates where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_store_order_realtime_events (like public.store_order_realtime_events);
insert into backup_qa_20261211.public_store_order_realtime_events select * from public.store_order_realtime_events where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_store_other_profile_requests (like public.store_other_profile_requests);
insert into backup_qa_20261211.public_store_other_profile_requests select * from public.store_other_profile_requests where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_store_reviews (like public.store_reviews);
insert into backup_qa_20261211.public_store_reviews select * from public.store_reviews where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_store_settings (like public.store_settings);
insert into backup_qa_20261211.public_store_settings select * from public.store_settings where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_store_subscriptions (like public.store_subscriptions);
insert into backup_qa_20261211.public_store_subscriptions select * from public.store_subscriptions where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_store_support_messages (like public.store_support_messages);
insert into backup_qa_20261211.public_store_support_messages select * from public.store_support_messages where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_store_support_tickets (like public.store_support_tickets);
insert into backup_qa_20261211.public_store_support_tickets select * from public.store_support_tickets where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_subscription_payments (like public.subscription_payments);
insert into backup_qa_20261211.public_subscription_payments select * from public.subscription_payments where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
create table if not exists backup_qa_20261211.public_user_roles (like public.user_roles);
insert into backup_qa_20261211.public_user_roles select * from public.user_roles where store_id = '11111111-1111-4111-8111-111111111111'::uuid;

-- =====================================================================
-- 2) DELECAO EXPLICITA — tabelas SEM cascade a partir da loja
--    (filhos antes dos pais; FKs internas do lote 0153 nao tem cascade)
-- =====================================================================
delete from private.store_payout_transfer_items where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
delete from private.store_settlement_entries    where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
delete from private.store_payout_requests       where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
delete from private.store_payout_preferences    where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
delete from private.stripe_order_payment_intents where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
delete from private.stripe_connect_accounts     where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
delete from private.stripe_billing_customers    where store_id = '11111111-1111-4111-8111-111111111111'::uuid;

-- SET NULL a partir de stores: sem o delete explicito, virariam orfas
-- anonimizadas da loja QA (audit_logs fica de fora POR DECISAO).
delete from public.external_order_events       where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
delete from public.store_provisioning_intents  where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
delete from private.financial_journals         where store_id = '11111111-1111-4111-8111-111111111111'::uuid;
delete from private.financial_ledger_entries   where owner_store_id = '11111111-1111-4111-8111-111111111111'::uuid;

-- RESTRICT contra auth.users: tentativas de checkout de add-on do
-- lojista QA precisam sair antes do DELETE em auth.users (a cascata da
-- loja ja cobre as linhas com store_id da loja; isto e o cinto extra).
delete from private.addon_checkout_attempts
 where actor_user_id in ((select id from auth.users where lower(email) in (
    'qa.lojista@comandiva.app',
    'e9c78af6fd29c1b4ee5bda4127815a95@courier.pediuaqui.internal',
    '9595a826cc551d050ca1503ccf1fc349@courier.pediuaqui.internal'
  )
     union
    select auth_user_id from public.courier_auth_identities
     where login_identifier in ('qa.entregador', 'qa.reteste')));

-- =====================================================================
-- 3) DELECAO DA LOJA — dispara ON DELETE CASCADE nas 76 tabelas 1f
--    (orders + order_items + deliveries + delivery_events + products +
--     categories + option_groups/items + couriers +
--     courier_auth_identities + customers + user_roles da loja +
--     assinaturas/pagamentos/billing por uso/whatsapp/etc.)
-- =====================================================================
delete from public.stores
 where id = '11111111-1111-4111-8111-111111111111'::uuid and slug = 'qa-ranks' and name = 'Loja QA Ranks';

-- =====================================================================
-- 4) USUARIOS QA — papeis e perfis (sem FK para auth.users: explicito),
--    auth.users por ultimo.
-- =====================================================================
delete from public.user_roles   where user_id in ((select id from auth.users where lower(email) in (
    'qa.lojista@comandiva.app',
    'e9c78af6fd29c1b4ee5bda4127815a95@courier.pediuaqui.internal',
    '9595a826cc551d050ca1503ccf1fc349@courier.pediuaqui.internal'
  )
     union
    select auth_user_id from public.courier_auth_identities
     where login_identifier in ('qa.entregador', 'qa.reteste')));
delete from public.user_profiles where id     in ((select id from auth.users where lower(email) in (
    'qa.lojista@comandiva.app',
    'e9c78af6fd29c1b4ee5bda4127815a95@courier.pediuaqui.internal',
    '9595a826cc551d050ca1503ccf1fc349@courier.pediuaqui.internal'
  )
     union
    select auth_user_id from public.courier_auth_identities
     where login_identifier in ('qa.entregador', 'qa.reteste')));

delete from auth.users
 where lower(email) in (
    'qa.lojista@comandiva.app',
    'e9c78af6fd29c1b4ee5bda4127815a95@courier.pediuaqui.internal',
    '9595a826cc551d050ca1503ccf1fc349@courier.pediuaqui.internal'
  )
   and lower(email) <> 'leo.cnunes@hotmail.com';

-- =====================================================================
-- 5) CONFERENCIA (esperado: 0 em todas as linhas no banco vivo pos-lote;
--    em replay vazio, 0 desde o inicio)
-- =====================================================================
select 'stores_qa' as item, count(*) as restantes
  from public.stores where slug = 'qa-ranks'
    or id = '11111111-1111-4111-8111-111111111111'::uuid
union all
select 'auth_users_qa', count(*) from auth.users where lower(email) in (
    'qa.lojista@comandiva.app',
    'e9c78af6fd29c1b4ee5bda4127815a95@courier.pediuaqui.internal',
    '9595a826cc551d050ca1503ccf1fc349@courier.pediuaqui.internal'
  )
union all
select 'user_roles_qa', count(*) from public.user_roles
  where user_id in ((select id from auth.users where lower(email) in (
    'qa.lojista@comandiva.app',
    'e9c78af6fd29c1b4ee5bda4127815a95@courier.pediuaqui.internal',
    '9595a826cc551d050ca1503ccf1fc349@courier.pediuaqui.internal'
  )
     union
    select auth_user_id from public.courier_auth_identities
     where login_identifier in ('qa.entregador', 'qa.reteste')))
union all
select 'couriers_qa', count(*) from public.couriers
  where id in ('44444444-4444-4444-8444-444444444444'::uuid,
               '3c81172f-4385-48a1-aa5c-3ae550a55215'::uuid)
union all
select 'pedidos_qa', count(*) from public.orders
  where id in ('43a0f01a-c644-4bd4-8c4e-80ed66bb54d4'::uuid,
               '949ac312-41ca-4a9f-a75e-8b87b7819548'::uuid)
union all
select 'produtos_qa', count(*) from public.products
  where id in ('66666666-6666-4666-8666-666666666666'::uuid,
               '77777777-7777-4777-8777-777777777777'::uuid,
               'db219709-6db5-4a3b-a6fa-be337bf0e690'::uuid);

commit;
