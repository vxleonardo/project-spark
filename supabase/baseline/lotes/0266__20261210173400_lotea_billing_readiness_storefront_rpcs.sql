-- LOTE A (melhoria Comandiva) — billing de add-ons, readiness do Stripe,
-- status publico de pagamento e validacao de fulfillment v2. Mesmo padrao
-- das irmas: SECURITY DEFINER, search_path fixo, grants minimos por papel.

-- ---------------------------------------------------------------------------
-- billing_complete_addon_checkout_session_create: registra a sessao de
-- checkout criada na Stripe para a tentativa de add-on (a assinatura em si
-- chega depois, pelo webhook, e e anexada por
-- billing_complete_addon_checkout_provider_create). O id da sessao nao tem
-- coluna propria em addon_checkout_attempts (diferente do plano) — ele e
-- validado e o estado util (url/status) e persistido.
-- ---------------------------------------------------------------------------
create or replace function public.billing_complete_addon_checkout_session_create(
  _actor_user_id uuid, _attempt_id uuid, _provider text, _provider_checkout_id text,
  _provider_status text, _checkout_url text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _attempt private.addon_checkout_attempts%rowtype;
begin
  select * into _attempt from private.addon_checkout_attempts where id = _attempt_id for update;
  if not found then raise exception 'CHECKOUT_ATTEMPT_NOT_FOUND' using errcode = 'P0001'; end if;
  if not private.is_store_manager_user(_actor_user_id, _attempt.store_id) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if lower(btrim(coalesce(_provider, ''))) <> 'stripe' or _attempt.provider <> 'stripe' then
    raise exception 'PROVIDER_MISMATCH' using errcode = 'P0001';
  end if;
  if nullif(btrim(coalesce(_provider_checkout_id, '')), '') is null
     or nullif(btrim(coalesce(_checkout_url, '')), '') is null then
    raise exception 'INVALID_PROVIDER_CHECKOUT' using errcode = 'P0001';
  end if;
  if _attempt.status not in ('created', 'provider_pending', 'checkout_ready') then
    raise exception 'CHECKOUT_ATTEMPT_NOT_COMPLETABLE' using errcode = 'P0001';
  end if;

  update private.addon_checkout_attempts
     set provider_status = nullif(btrim(coalesce(_provider_status, '')), ''),
         checkout_url = btrim(_checkout_url),
         status = 'checkout_ready', failure_code = null, last_error = null, updated_at = now()
   where id = _attempt.id
  returning * into _attempt;

  return jsonb_build_object(
    'attempt_id', _attempt.id, 'attempt_status', _attempt.status,
    'subscription_id', _attempt.addon_subscription_id, 'provider', 'stripe',
    'provider_checkout_id', btrim(_provider_checkout_id),
    'provider_status', _attempt.provider_status, 'checkout_url', _attempt.checkout_url,
    'external_reference', _attempt.external_reference);
end;
$function$;

-- ---------------------------------------------------------------------------
-- billing_reconcile_stripe_subscription: reconcilia a assinatura de ADD-ON a
-- partir do webhook (external_reference comandiva:addon:<attempt_id>),
-- espelhando a irma de plano: anexa a assinatura do provedor quando ela
-- aparece e aplica o estado canonico via private.*.
-- ---------------------------------------------------------------------------
create or replace function public.billing_reconcile_stripe_subscription(
  _provider_subscription_id text, _provider_status text, _external_reference text,
  _provider_price_id text, _current_period_start timestamp with time zone,
  _current_period_end timestamp with time zone, _cancel_at_period_end boolean
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
declare
  _attempt_id uuid;
  _attempt private.addon_checkout_attempts%rowtype;
  _sub public.store_addon_subscriptions%rowtype;
  _status text := lower(btrim(coalesce(_provider_status, '')));
  _canonical text;
  _grace_until timestamp with time zone := null;
  _initial_checkout boolean := false;
  _policy public.billing_policy%rowtype;
begin
  if nullif(btrim(coalesce(_provider_subscription_id, '')), '') is null then
    raise exception 'SUBSCRIPTION_ID_REQUIRED' using errcode = 'P0001';
  end if;

  _canonical := case
    when _status = 'active' then 'active'
    when _status = 'trialing' then 'trial'
    when _status = 'past_due' then 'past_due'
    when _status = 'unpaid' then 'grace_period'
    when _status = 'paused' then 'suspended'
    when _status in ('canceled', 'incomplete_expired') then 'cancelled'
    when _status = 'incomplete' then 'pending'
    else null
  end;
  if _canonical is null then
    raise exception 'UNSUPPORTED_PROVIDER_STATUS' using errcode = 'P0001';
  end if;

  select * into _sub from public.store_addon_subscriptions
   where billing_provider = 'stripe' and provider_subscription_id = btrim(_provider_subscription_id)
   limit 1 for update;

  if not found then
    if coalesce(_external_reference, '') !~ '^comandiva:addon:[0-9a-f-]{36}$' then
      raise exception 'EXTERNAL_REFERENCE_INVALID' using errcode = 'P0001';
    end if;
    _attempt_id := split_part(_external_reference, ':', 3)::uuid;
    select * into _attempt from private.addon_checkout_attempts where id = _attempt_id for update;
    if not found then raise exception 'ADDON_CHECKOUT_NOT_FOUND' using errcode = 'P0001'; end if;

    perform private.attach_addon_provider_subscription(
      _attempt.addon_subscription_id, 'stripe', btrim(_provider_subscription_id), null, _provider_status);

    update private.addon_checkout_attempts
       set provider_subscription_id = btrim(_provider_subscription_id),
           provider_status = _provider_status,
           status = case
             when _canonical in ('active', 'trial') then 'completed'
             when _canonical = 'cancelled' then 'cancelled'
             else status end,
           updated_at = now()
     where id = _attempt.id;

    select * into _sub from public.store_addon_subscriptions
     where id = _attempt.addon_subscription_id for update;
    _initial_checkout := true;
  end if;

  if _canonical = 'grace_period' then
    select * into _policy from public.billing_policy where policy_key = 'default';
    _grace_until := now() + make_interval(days => coalesce(_policy.payment_grace_days, 7));
  end if;

  perform private.apply_addon_provider_subscription_state(
    'stripe', btrim(_provider_subscription_id), _provider_status, _canonical,
    _current_period_start, _current_period_end,
    null,
    _grace_until, coalesce(_cancel_at_period_end, false));

  select * into _sub from public.store_addon_subscriptions where id = _sub.id;

  return jsonb_build_object(
    'kind', 'addon', 'store_id', _sub.store_id, 'subscription_id', _sub.id,
    'status', _sub.status, 'provider_status', _sub.provider_status,
    'initial_checkout', _initial_checkout);
end;
$function$;

-- ---------------------------------------------------------------------------
-- get_stripe_runtime_readiness: retrato publico (para o painel) da prontidao
-- do Stripe. Sem segredo configurado, responde o estado "nao configurado"
-- gravado por backend_record_stripe_runtime_readiness — nunca erro.
-- ---------------------------------------------------------------------------
create or replace function public.get_stripe_runtime_readiness()
returns jsonb
language plpgsql
stable security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _row private.stripe_runtime_readiness%rowtype;
  _connect boolean;
  _secret boolean; _pub boolean; _wh boolean; _connected boolean;
begin
  if not (private.is_platform_admin()
          or exists (select 1 from public.user_roles r
                      where r.user_id = auth.uid() and r.is_active
                        and r.store_id is not null
                        and r.role in ('proprietario', 'gerente'))) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  select * into _row from private.stripe_runtime_readiness where id = true;
  _secret := coalesce(_row.secret_key_configured, false);
  _pub := coalesce(_row.publishable_key_configured, false);
  _wh := coalesce(_row.webhook_secret_configured, false);
  _connected := coalesce(_row.provider_connected, false);
  _connect := coalesce((_row.metadata ->> 'connect_enabled')::boolean, false);

  return jsonb_build_object(
    'secret_key_configured', _secret,
    'publishable_key_configured', _pub,
    'webhook_secret_configured', _wh,
    'connect_enabled', _connect,
    'provider_connected', _connected,
    'ready_for_billing', _secret and _pub and _connected,
    'ready_for_connect', _secret and _connected and _connect,
    'ready_for_webhooks', _secret and _wh,
    'checked_at', _row.checked_at,
    'last_error', _row.metadata ->> 'last_error'
  );
end;
$function$;

-- ---------------------------------------------------------------------------
-- get_public_order_stripe_payment_status: status do pagamento online para a
-- pagina publica de acompanhamento (prova de posse = hash do tracking token,
-- mesmo padrao de backend_get_order_stripe_checkout_context).
-- ---------------------------------------------------------------------------
create or replace function public.get_public_order_stripe_payment_status(_order_id uuid, _tracking_token text)
returns jsonb
language plpgsql
stable security definer
set search_path to 'pg_catalog', 'public', 'private', 'extensions'
as $function$
declare
  o public.orders%rowtype;
  i private.stripe_order_payment_intents%rowtype;
  token_hash text;
begin
  if _tracking_token is null or length(_tracking_token) < 16 then return null; end if;
  token_hash := encode(sha256(convert_to(_tracking_token, 'UTF8')), 'hex');
  select * into o from public.orders where id = _order_id and tracking_token_hash = token_hash;
  if not found then return null; end if;

  select * into i from private.stripe_order_payment_intents where order_id = o.id;
  if found then
    return jsonb_build_object(
      'configured', true,
      'status', i.status,
      'amount_cents', i.amount_cents,
      'currency', lower(i.currency),
      'updated_at', i.updated_at
    );
  end if;

  return jsonb_build_object(
    'configured', o.payment_method_kind is not distinct from 'stripe_online',
    'status', coalesce(o.payment_status, 'pending'),
    'amount_cents', round(o.total_amount * 100)::integer,
    'currency', 'brl',
    'updated_at', o.updated_at
  );
end;
$function$;

-- ---------------------------------------------------------------------------
-- storefront_validate_fulfillment_v2: validacao do wizard publico com os 3
-- modos de preco de entrega (bairro / taxa fixa / raio com distancia),
-- estendendo a v1 sem mudar o contrato dela.
-- ---------------------------------------------------------------------------
create or replace function public.storefront_validate_fulfillment_v2(
  _slug text, _fulfillment_type text, _delivery_area_id uuid default null,
  _configuration_version text default null,
  _latitude numeric default null, _longitude numeric default null
)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  v_cfg jsonb := public.storefront_fulfillment(_slug);
  v_errors text[] := array[]::text[];
  v_area jsonb := null;
  v_type text := lower(coalesce(_fulfillment_type, ''));
  v_store_id uuid;
  v_mode text := 'neighborhood';
  v_fee numeric := null;
  v_minimum numeric := null;
  v_eta integer := null;
  v_distance_km numeric := null;
  v_band public.store_delivery_radius_bands%rowtype;
  v_settings public.store_delivery_pricing_settings%rowtype;
  v_store_lat numeric; v_store_lng numeric;
begin
  if v_cfg is null then return null; end if;

  select st.id, st.latitude, st.longitude into v_store_id, v_store_lat, v_store_lng
    from public.stores st
   where st.slug = public.storefront_normalize_slug(_slug) and st.status = 'ativa'
   limit 1;

  select * into v_settings from public.store_delivery_pricing_settings where store_id = v_store_id;
  if found and v_settings.mode in ('neighborhood', 'fixed', 'radius') then
    v_mode := v_settings.mode;
  end if;

  if v_type not in ('entrega', 'retirada') then
    v_errors := v_errors || 'FULFILLMENT_INVALID';
  elsif v_type = 'entrega' and not (v_cfg ->> 'deliveryEnabled')::boolean then
    v_errors := v_errors || 'FULFILLMENT_UNAVAILABLE';
  elsif v_type = 'retirada' and not (v_cfg ->> 'pickupEnabled')::boolean then
    v_errors := v_errors || 'FULFILLMENT_UNAVAILABLE';
  end if;

  if v_type = 'entrega' and cardinality(v_errors) = 0 then
    if v_mode = 'neighborhood' then
      if _delivery_area_id is null then
        v_errors := v_errors || 'AREA_REQUIRED';
      else
        select a into v_area
          from jsonb_array_elements(v_cfg -> 'deliveryAreas') a
         where (a ->> 'id')::uuid = _delivery_area_id
         limit 1;
        if v_area is null then
          v_errors := v_errors || 'AREA_UNAVAILABLE';
        else
          v_fee := (v_area ->> 'deliveryFee')::numeric;
          v_minimum := (v_area ->> 'minimumOrderAmount')::numeric;
          v_eta := (v_area ->> 'estimatedMinutes')::integer;
        end if;
      end if;
    elsif v_mode = 'fixed' then
      v_fee := coalesce(v_settings.fixed_fee, 0);
      v_minimum := v_settings.fixed_min_order_amount;
      v_eta := v_settings.fixed_eta_minutes;
    elsif v_mode = 'radius' then
      if _latitude is null or _longitude is null then
        v_errors := v_errors || 'AREA_UNAVAILABLE';
      elsif v_store_lat is null or v_store_lng is null then
        v_errors := v_errors || 'FULFILLMENT_UNAVAILABLE';
      else
        v_distance_km := round(private.delivery_distance_km(v_store_lat, v_store_lng, _latitude, _longitude), 2);
        select * into v_band from public.store_delivery_radius_bands b
         where b.store_id = v_store_id and b.is_active
           and v_distance_km <= b.max_distance_km
         order by b.max_distance_km
         limit 1;
        if not found then
          v_errors := v_errors || 'AREA_UNAVAILABLE';
        else
          v_fee := v_band.delivery_fee;
          v_minimum := v_band.min_order_amount;
          v_eta := v_band.eta_minutes;
        end if;
      end if;
    end if;
  end if;

  if _configuration_version is not null
     and _configuration_version <> (v_cfg ->> 'configurationVersion') then
    v_errors := v_errors || 'CONFIGURATION_CHANGED';
  end if;

  return jsonb_build_object(
    'isValid', cardinality(v_errors) = 0,
    'configurationVersion', v_cfg ->> 'configurationVersion',
    'fulfillmentType', case when v_type in ('entrega', 'retirada') then v_type else null end,
    'deliveryPricingMode', v_mode,
    'storeIsOpen', (v_cfg ->> 'storeIsOpen')::boolean,
    'deliveryEnabled', (v_cfg ->> 'deliveryEnabled')::boolean,
    'pickupEnabled', (v_cfg ->> 'pickupEnabled')::boolean,
    'deliveryArea', v_area,
    'deliveryFee', v_fee,
    'minimumOrderAmount', v_minimum,
    'estimatedMinutes', coalesce(v_eta, (v_cfg ->> 'defaultPreparationMinutes')::integer),
    'distanceKm', v_distance_km,
    'validationErrors', to_jsonb(v_errors)
  );
end;
$function$;

-- Grants por papel (padrao das irmas de cada familia).
revoke all on function public.billing_complete_addon_checkout_session_create(uuid, uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.billing_reconcile_stripe_subscription(text, text, text, text, timestamp with time zone, timestamp with time zone, boolean) from public, anon, authenticated;
revoke all on function public.get_stripe_runtime_readiness() from public, anon;
revoke all on function public.get_public_order_stripe_payment_status(uuid, text) from public, anon, authenticated;
revoke all on function public.storefront_validate_fulfillment_v2(text, text, uuid, text, numeric, numeric) from public, anon, authenticated;

grant execute on function public.billing_complete_addon_checkout_session_create(uuid, uuid, text, text, text, text) to service_role;
grant execute on function public.billing_reconcile_stripe_subscription(text, text, text, text, timestamp with time zone, timestamp with time zone, boolean) to service_role;
grant execute on function public.get_stripe_runtime_readiness() to authenticated, service_role;
grant execute on function public.get_public_order_stripe_payment_status(uuid, text) to service_role;
grant execute on function public.storefront_validate_fulfillment_v2(text, text, uuid, text, numeric, numeric) to service_role;
