-- LOTE A (melhoria Comandiva) — as 10 RPCs backend_* da familia Stripe que as
-- Edge Functions comandiva-stripe* / comandiva-professional-services chamam e
-- que so existiam no banco antigo. Padrao das irmas public.backend_*:
-- SECURITY DEFINER, search_path fixo, EXECUTE somente para service_role.
-- Sem segredos configurados elas ja respondem de forma coerente (readiness
-- reporta "nao configurado"; consultas retornam null/objeto vazio seguro).

-- ---------------------------------------------------------------------------
-- backend_authorize_store_manager: o ator e gestor da loja (ou admin da
-- plataforma)? Usado como portao das Edges antes de operar pela loja.
-- ---------------------------------------------------------------------------
create or replace function public.backend_authorize_store_manager(_actor_user_id uuid, _store_id uuid)
returns boolean
language sql
stable security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
  select coalesce(private.is_store_manager_user(_actor_user_id, _store_id), false)
      or coalesce(private.is_platform_admin_user(_actor_user_id), false);
$function$;

-- ---------------------------------------------------------------------------
-- backend_claim_stripe_webhook_event / backend_finalize_stripe_webhook_event:
-- ledger de webhooks em private.billing_webhook_events (provider='stripe'),
-- mesma semantica process/duplicate/busy das irmas claim_meta_whatsapp_*.
-- ---------------------------------------------------------------------------
create or replace function public.backend_claim_stripe_webhook_event(
  _event_id text, _event_type text, _connected_account_id text default null
)
returns text
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _existing private.billing_webhook_events%rowtype;
  _key text := left(nullif(btrim(coalesce(_event_id, '')), ''), 512);
  _type text := left(coalesce(nullif(btrim(coalesce(_event_type, '')), ''), 'unknown'), 120);
begin
  if _key is null then raise exception 'INVALID_WEBHOOK_EVENT_KEY' using errcode = 'P0001'; end if;

  insert into private.billing_webhook_events
    (provider, provider_event_key, event_type, resource_id, signature_valid,
     processing_status, attempt_count, payload, processing_started_at)
  values ('stripe', _key, _type, left(nullif(btrim(coalesce(_connected_account_id, '')), ''), 512), true,
          'processing', 1, '{}'::jsonb, now())
  on conflict (provider, provider_event_key) do nothing;

  if found then return 'process'; end if;

  select * into _existing from private.billing_webhook_events e
   where e.provider = 'stripe' and e.provider_event_key = _key for update;
  if _existing.processing_status in ('processed', 'ignored') then return 'duplicate'; end if;
  if _existing.processing_status = 'processing'
     and _existing.processing_started_at > now() - interval '5 minutes' then
    return 'busy';
  end if;

  update private.billing_webhook_events
     set processing_status = 'processing', last_error = null,
         attempt_count = attempt_count + 1, processing_started_at = now()
   where id = _existing.id;
  return 'process';
end;
$function$;

create or replace function public.backend_finalize_stripe_webhook_event(
  _event_id text, _processing_status text, _last_error text default null
)
returns boolean
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
begin
  if _processing_status not in ('processed', 'ignored', 'failed') then
    raise exception 'INVALID_WEBHOOK_STATUS' using errcode = 'P0001';
  end if;
  update private.billing_webhook_events
     set processing_status = _processing_status,
         processed_at = case when _processing_status in ('processed', 'ignored') then now() else processed_at end,
         last_error = left(_last_error, 500)
   where provider = 'stripe' and provider_event_key = _event_id;
  return found;
end;
$function$;

-- ---------------------------------------------------------------------------
-- Clientes de cobranca da loja (assinaturas SaaS / add-ons).
-- ---------------------------------------------------------------------------
create or replace function public.backend_get_stripe_billing_customer(_store_id uuid)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _row private.stripe_billing_customers;
begin
  select * into _row from private.stripe_billing_customers where store_id = _store_id;
  if not found then return null; end if;
  return to_jsonb(_row);
end;
$function$;

create or replace function public.backend_upsert_stripe_billing_customer(
  _store_id uuid, _stripe_customer_id text, _email text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _row private.stripe_billing_customers;
begin
  if nullif(btrim(coalesce(_stripe_customer_id, '')), '') is null then
    raise exception 'STRIPE_CUSTOMER_REQUIRED' using errcode = 'P0001';
  end if;
  insert into private.stripe_billing_customers (store_id, stripe_customer_id, email, updated_at)
  values (_store_id, btrim(_stripe_customer_id), nullif(btrim(coalesce(_email, '')), ''), now())
  on conflict (store_id) do update
    set stripe_customer_id = excluded.stripe_customer_id,
        email = coalesce(excluded.email, private.stripe_billing_customers.email),
        updated_at = now()
  returning * into _row;
  return to_jsonb(_row);
end;
$function$;

-- ---------------------------------------------------------------------------
-- Contas Connect (recebedores) das lojas.
-- ---------------------------------------------------------------------------
create or replace function public.backend_get_stripe_connect_account(_store_id uuid)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _row private.stripe_connect_accounts;
begin
  select * into _row from private.stripe_connect_accounts where store_id = _store_id;
  if not found then return null; end if;
  return to_jsonb(_row);
end;
$function$;

create or replace function public.backend_get_stripe_connect_store_id(_stripe_account_id text)
returns text
language plpgsql
stable security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _store_id uuid;
begin
  select store_id into _store_id from private.stripe_connect_accounts
   where stripe_account_id = btrim(coalesce(_stripe_account_id, ''));
  return _store_id;
end;
$function$;

-- Variante "recipient" usada pelo onboarding e pelo webhook de Connect:
-- inclui transfers_enabled e os campos de controller (dashboard/fees/losses),
-- que nao tem coluna propria e ficam no metadata. Mantem o mesmo efeito
-- colateral da irma backend_upsert_stripe_connect_account sobre a forma de
-- pagamento online da loja.
create or replace function public.backend_upsert_stripe_connect_recipient(
  _store_id uuid, _stripe_account_id text, _country text default null,
  _business_type text default null, _details_submitted boolean default false,
  _charges_enabled boolean default false, _payouts_enabled boolean default false,
  _transfers_enabled boolean default false, _requirements_currently_due jsonb default '[]'::jsonb,
  _dashboard_type text default null, _fees_payer text default null,
  _losses_payer text default null, _metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
declare
  v private.stripe_connect_accounts%rowtype;
  _meta jsonb := coalesce(_metadata, '{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
    'dashboard_type', nullif(btrim(coalesce(_dashboard_type, '')), ''),
    'fees_payer', nullif(btrim(coalesce(_fees_payer, '')), ''),
    'losses_payer', nullif(btrim(coalesce(_losses_payer, '')), '')
  ));
begin
  if nullif(btrim(coalesce(_stripe_account_id, '')), '') is null then
    raise exception 'STRIPE_ACCOUNT_REQUIRED' using errcode = 'P0001';
  end if;

  insert into private.stripe_connect_accounts
    (store_id, stripe_account_id, country, business_type, details_submitted,
     charges_enabled, payouts_enabled, transfers_enabled, requirements_currently_due,
     metadata, updated_at)
  values (_store_id, btrim(_stripe_account_id), nullif(btrim(coalesce(_country, '')), ''),
          nullif(btrim(coalesce(_business_type, '')), ''), coalesce(_details_submitted, false),
          coalesce(_charges_enabled, false), coalesce(_payouts_enabled, false),
          coalesce(_transfers_enabled, false), coalesce(_requirements_currently_due, '[]'::jsonb),
          _meta, now())
  on conflict (store_id) do update
    set stripe_account_id = excluded.stripe_account_id,
        country = excluded.country,
        business_type = excluded.business_type,
        details_submitted = excluded.details_submitted,
        charges_enabled = excluded.charges_enabled,
        payouts_enabled = excluded.payouts_enabled,
        transfers_enabled = excluded.transfers_enabled,
        requirements_currently_due = excluded.requirements_currently_due,
        metadata = private.stripe_connect_accounts.metadata || excluded.metadata,
        updated_at = now()
  returning * into v;

  if coalesce(_charges_enabled, false) then
    insert into public.payment_methods (store_id, kind, label, instructions, needs_change, is_active, sort_order, available_for_delivery, available_for_pickup, updated_at)
    values (_store_id, 'stripe_online'::public.payment_method_kind, 'Cartão online · Stripe', 'Pagamento seguro online por cartão. Você será redirecionado para a Stripe após enviar o pedido.', false, true, 5, true, true, now())
    on conflict (store_id, label) do update set
      kind = 'stripe_online'::public.payment_method_kind,
      instructions = excluded.instructions,
      needs_change = false,
      is_active = true,
      available_for_delivery = true,
      available_for_pickup = true,
      updated_at = now();
  else
    update public.payment_methods
       set is_active = false, updated_at = now()
     where store_id = _store_id and kind = 'stripe_online'::public.payment_method_kind;
  end if;

  return jsonb_build_object(
    'store_id', v.store_id, 'stripe_account_id', v.stripe_account_id,
    'charges_enabled', v.charges_enabled, 'payouts_enabled', v.payouts_enabled,
    'transfers_enabled', v.transfers_enabled, 'details_submitted', v.details_submitted);
end;
$function$;

-- ---------------------------------------------------------------------------
-- backend_record_stripe_runtime_readiness: grava o retrato singleton de
-- prontidao do provedor (sem segredo = tudo falso, checked_at atualizado).
-- Campos sem coluna (connect_enabled, health status, erro) vivem no metadata.
-- ---------------------------------------------------------------------------
create or replace function public.backend_record_stripe_runtime_readiness(
  _secret_key_configured boolean, _publishable_key_configured boolean,
  _webhook_secret_configured boolean, _connect_enabled boolean,
  _provider_connected boolean, _last_health_status integer default null,
  _last_error text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _row private.stripe_runtime_readiness;
begin
  insert into private.stripe_runtime_readiness
    (id, provider_connected, publishable_key_configured, secret_key_configured,
     webhook_secret_configured, checked_at, metadata, updated_at)
  values (true, coalesce(_provider_connected, false), coalesce(_publishable_key_configured, false),
          coalesce(_secret_key_configured, false), coalesce(_webhook_secret_configured, false),
          now(),
          jsonb_build_object('connect_enabled', coalesce(_connect_enabled, false),
                             'last_health_status', _last_health_status,
                             'last_error', nullif(btrim(coalesce(_last_error, '')), '')),
          now())
  on conflict (id) do update
    set provider_connected = excluded.provider_connected,
        publishable_key_configured = excluded.publishable_key_configured,
        secret_key_configured = excluded.secret_key_configured,
        webhook_secret_configured = excluded.webhook_secret_configured,
        checked_at = excluded.checked_at,
        metadata = private.stripe_runtime_readiness.metadata || excluded.metadata,
        updated_at = now()
  returning * into _row;
  return to_jsonb(_row);
end;
$function$;

-- ---------------------------------------------------------------------------
-- backend_upsert_order_settlement: projeta a liquidacao do pedido pago
-- online (bruto - taxa Stripe - taxa da plataforma = liquido da loja) em
-- private.store_settlement_entries, de forma idempotente por pedido+intent,
-- e completa charge/balance transaction na intencao de pagamento.
-- ---------------------------------------------------------------------------
create or replace function public.backend_upsert_order_settlement(
  _order_id uuid, _store_id uuid, _payment_intent_id text, _charge_id text,
  _balance_transaction_id text, _gross_cents integer, _stripe_fee_cents integer,
  _platform_fee_cents integer, _available_at timestamp with time zone,
  _metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
declare
  _row private.store_settlement_entries;
  _net integer := greatest(coalesce(_gross_cents, 0) - greatest(coalesce(_stripe_fee_cents, 0), 0)
                           - greatest(coalesce(_platform_fee_cents, 0), 0), 0);
  _meta jsonb := coalesce(_metadata, '{}'::jsonb) || jsonb_build_object(
    'payment_intent_id', nullif(btrim(coalesce(_payment_intent_id, '')), ''),
    'charge_id', nullif(btrim(coalesce(_charge_id, '')), ''),
    'balance_transaction_id', nullif(btrim(coalesce(_balance_transaction_id, '')), '')
  );
begin
  if nullif(btrim(coalesce(_payment_intent_id, '')), '') is null then
    raise exception 'STRIPE_PAYMENT_INTENT_REQUIRED' using errcode = 'P0001';
  end if;
  if _gross_cents is null or _gross_cents < 0 then
    raise exception 'SETTLEMENT_AMOUNT_INVALID' using errcode = 'P0001';
  end if;

  update private.stripe_order_payment_intents
     set stripe_charge_id = coalesce(nullif(btrim(coalesce(_charge_id, '')), ''), stripe_charge_id),
         stripe_balance_transaction_id = coalesce(nullif(btrim(coalesce(_balance_transaction_id, '')), ''), stripe_balance_transaction_id),
         updated_at = now()
   where stripe_payment_intent_id = btrim(_payment_intent_id) and order_id = _order_id and store_id = _store_id;

  select * into _row from private.store_settlement_entries
   where order_id = _order_id and provider_payment_id = btrim(_payment_intent_id)
   limit 1 for update;

  if found then
    update private.store_settlement_entries
       set gross_amount_cents = _gross_cents,
           merchant_payable_cents = _net,
           platform_order_fee_cents = greatest(coalesce(_platform_fee_cents, 0), 0),
           stripe_processing_fee_cents = greatest(coalesce(_stripe_fee_cents, 0), 0),
           available_at = coalesce(_available_at, available_at),
           metadata = metadata || _meta,
           updated_at = now()
     where id = _row.id
    returning * into _row;
  else
    insert into private.store_settlement_entries
      (store_id, order_id, provider_payment_id, status, gross_amount_cents,
       merchant_payable_cents, platform_order_fee_cents, stripe_processing_fee_cents,
       available_at, metadata, updated_at)
    values (_store_id, _order_id, btrim(_payment_intent_id), 'available', _gross_cents,
            _net, greatest(coalesce(_platform_fee_cents, 0), 0),
            greatest(coalesce(_stripe_fee_cents, 0), 0), _available_at, _meta, now())
    returning * into _row;
  end if;

  return jsonb_build_object(
    'settlement_id', _row.id, 'order_id', _row.order_id, 'store_id', _row.store_id,
    'gross_cents', _row.gross_amount_cents, 'merchant_payable_cents', _row.merchant_payable_cents,
    'platform_fee_cents', _row.platform_order_fee_cents, 'stripe_fee_cents', _row.stripe_processing_fee_cents,
    'available_at', _row.available_at, 'status', _row.status);
end;
$function$;

-- Grants: somente service_role (padrao das irmas backend_*).
revoke all on function public.backend_authorize_store_manager(uuid, uuid) from public, anon, authenticated;
revoke all on function public.backend_claim_stripe_webhook_event(text, text, text) from public, anon, authenticated;
revoke all on function public.backend_finalize_stripe_webhook_event(text, text, text) from public, anon, authenticated;
revoke all on function public.backend_get_stripe_billing_customer(uuid) from public, anon, authenticated;
revoke all on function public.backend_upsert_stripe_billing_customer(uuid, text, text) from public, anon, authenticated;
revoke all on function public.backend_get_stripe_connect_account(uuid) from public, anon, authenticated;
revoke all on function public.backend_get_stripe_connect_store_id(text) from public, anon, authenticated;
revoke all on function public.backend_upsert_stripe_connect_recipient(uuid, text, text, text, boolean, boolean, boolean, boolean, jsonb, text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.backend_record_stripe_runtime_readiness(boolean, boolean, boolean, boolean, boolean, integer, text) from public, anon, authenticated;
revoke all on function public.backend_upsert_order_settlement(uuid, uuid, text, text, text, integer, integer, integer, timestamp with time zone, jsonb) from public, anon, authenticated;

grant execute on function public.backend_authorize_store_manager(uuid, uuid) to service_role;
grant execute on function public.backend_claim_stripe_webhook_event(text, text, text) to service_role;
grant execute on function public.backend_finalize_stripe_webhook_event(text, text, text) to service_role;
grant execute on function public.backend_get_stripe_billing_customer(uuid) to service_role;
grant execute on function public.backend_upsert_stripe_billing_customer(uuid, text, text) to service_role;
grant execute on function public.backend_get_stripe_connect_account(uuid) to service_role;
grant execute on function public.backend_get_stripe_connect_store_id(text) to service_role;
grant execute on function public.backend_upsert_stripe_connect_recipient(uuid, text, text, text, boolean, boolean, boolean, boolean, jsonb, text, text, text, jsonb) to service_role;
grant execute on function public.backend_record_stripe_runtime_readiness(boolean, boolean, boolean, boolean, boolean, integer, text) to service_role;
grant execute on function public.backend_upsert_order_settlement(uuid, uuid, text, text, text, integer, integer, integer, timestamp with time zone, jsonb) to service_role;
