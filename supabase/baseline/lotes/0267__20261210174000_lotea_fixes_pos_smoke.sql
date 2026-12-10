-- LOTE A (melhoria Comandiva) — correcoes pos-smoke dos lotes 0265/0266.
-- 1) backend_claim_stripe_webhook_event: o CHECK de
--    private.billing_webhook_events so aceita processing_status em
--    (received, processed, ignored, failed) — nao existe 'processing'.
--    O estado "reivindicado" passa a ser received + processing_started_at.
-- 2) storefront_validate_fulfillment_v2: neste Postgres, text[] || 'literal'
--    resolve como concatenacao array||array e quebra com
--    'malformed array literal' (a v1 tem o mesmo defeito latente nos caminhos
--    de erro — registrado no relatorio do lote). Troca para array_append.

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

  -- O CHECK de private.billing_webhook_events so aceita
  -- received/processed/ignored/failed: 'received' + processing_started_at
  -- e o estado "reivindicado" deste ledger.
  insert into private.billing_webhook_events
    (provider, provider_event_key, event_type, resource_id, signature_valid,
     processing_status, attempt_count, payload, processing_started_at)
  values ('stripe', _key, _type, left(nullif(btrim(coalesce(_connected_account_id, '')), ''), 512), true,
          'received', 1, '{}'::jsonb, now())
  on conflict (provider, provider_event_key) do nothing;

  if found then return 'process'; end if;

  select * into _existing from private.billing_webhook_events e
   where e.provider = 'stripe' and e.provider_event_key = _key for update;
  if _existing.processing_status in ('processed', 'ignored') then return 'duplicate'; end if;
  if _existing.processing_status = 'received'
     and _existing.processing_started_at > now() - interval '5 minutes' then
    return 'busy';
  end if;

  update private.billing_webhook_events
     set last_error = null,
         attempt_count = attempt_count + 1, processing_started_at = now()
   where id = _existing.id;
  return 'process';
end;
$function$;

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
    v_errors := array_append(v_errors, 'FULFILLMENT_INVALID');
  elsif v_type = 'entrega' and not (v_cfg ->> 'deliveryEnabled')::boolean then
    v_errors := array_append(v_errors, 'FULFILLMENT_UNAVAILABLE');
  elsif v_type = 'retirada' and not (v_cfg ->> 'pickupEnabled')::boolean then
    v_errors := array_append(v_errors, 'FULFILLMENT_UNAVAILABLE');
  end if;

  if v_type = 'entrega' and cardinality(v_errors) = 0 then
    if v_mode = 'neighborhood' then
      if _delivery_area_id is null then
        v_errors := array_append(v_errors, 'AREA_REQUIRED');
      else
        select a into v_area
          from jsonb_array_elements(v_cfg -> 'deliveryAreas') a
         where (a ->> 'id')::uuid = _delivery_area_id
         limit 1;
        if v_area is null then
          v_errors := array_append(v_errors, 'AREA_UNAVAILABLE');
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
        v_errors := array_append(v_errors, 'AREA_UNAVAILABLE');
      elsif v_store_lat is null or v_store_lng is null then
        v_errors := array_append(v_errors, 'FULFILLMENT_UNAVAILABLE');
      else
        v_distance_km := round(private.delivery_distance_km(v_store_lat, v_store_lng, _latitude, _longitude), 2);
        select * into v_band from public.store_delivery_radius_bands b
         where b.store_id = v_store_id and b.is_active
           and v_distance_km <= b.max_distance_km
         order by b.max_distance_km
         limit 1;
        if not found then
          v_errors := array_append(v_errors, 'AREA_UNAVAILABLE');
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
    v_errors := array_append(v_errors, 'CONFIGURATION_CHANGED');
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
