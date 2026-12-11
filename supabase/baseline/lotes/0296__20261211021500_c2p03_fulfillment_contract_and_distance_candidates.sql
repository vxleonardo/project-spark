-- Lote C2-P03 (Programa Perfeicao, Ciclo 2) — fecha o contrato publico de
-- atendimento e corrige a RPC de candidatos por distancia. Dois defeitos
-- provados no banco vivo em 11/12/2026 (E2E completo, loja qa-ranks):
--
-- DEFEITO 1 — checkout com ENTREGA impossivel em TODAS as lojas no modo
-- bairro (o padrao). A RPC public.storefront_fulfillment (lote 0022) nunca
-- passou a devolver os campos do contrato de 3 modos que o cliente e o
-- validador v2 (lote 0266) ja esperam:
--   deliveryPricingMode, storeLocationReady, fixedQuote, radiusBands.
-- Sem deliveryPricingMode, o assistente do cliente
-- (src/storefront/customer/customer-wizard.context.tsx) compara
-- `configuration.deliveryPricingMode === "neighborhood"` com undefined,
-- grava o endereco com neighborhoodId = NULL e a revisao nao encontra o
-- bairro escolhido: "Este bairro nao esta mais disponivel para entrega."
-- e o botao de confirmar fica desabilitado — mesmo com a validacao do
-- servidor respondendo isValid=true para o bairro certo (provado via
-- Edge pediu-public-support contra o vivo). Retirada nao passa por esse
-- caminho, por isso so a entrega quebrava.
-- Correcao: a funcao passa a emitir os 4 campos, resolvendo o modo
-- EXATAMENTE como o validador v2 faz (linha em
-- store_delivery_pricing_settings; sem linha ou modo fora da lista =
-- 'neighborhood'), e o configurationVersion incorpora os carimbos de
-- pricing settings e radius bands (mudar modo/taxa invalida a sessao do
-- cliente, como ja acontece com bairros/loja/store_settings). Todos os
-- campos antigos voltam identicos.
--
-- DEFEITO 2 — public.list_delivery_neighborhood_distance_candidates
-- (lote 0186) retorna HTTP 400 para qualquer loja COM coordenadas:
--   42803: column "a.neighborhood_name" must appear in the GROUP BY
--          clause or be used in an aggregate function
-- O SELECT projeta btrim(coalesce(a.neighborhood_name,'')) mas o GROUP BY
-- traz btrim(a.neighborhood_name) — expressoes diferentes, o Postgres
-- recusa. Loja sem coordenadas nem chega aqui (retorno gracioso
-- storeLocationReady=false), por isso o defeito so aparece nas lojas
-- configuradas de verdade. Correcao: GROUP BY com a MESMA expressao do
-- SELECT. Provado no vivo com o JWT do lojista QA (HTTP 400, code 42803).
--
-- Sem mudanca de dados, sem grants novos (as duas funcoes mantem os
-- grants atuais: CREATE OR REPLACE preserva privilegios).

create or replace function public.storefront_fulfillment(_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_slug text := public.storefront_normalize_slug(_slug);
  s record;
  v_store jsonb;
  v_areas jsonb;
  v_version text;
  v_settings public.store_delivery_pricing_settings%rowtype;
  v_mode text := 'neighborhood';
  v_fixed jsonb := null;
  v_bands jsonb := '[]'::jsonb;
begin
  if v_slug is null then
    return null;
  end if;

  v_store := public.storefront_store(v_slug);
  if v_store is null then
    return null;
  end if;

  select st.id, st.name, st.accepts_delivery, st.accepts_pickup, st.latitude, st.longitude
    into s
    from public.stores st
   where st.slug = v_slug and st.status = 'ativa'
   limit 1;

  if not found then
    return null;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', n.id,
           'name', n.name,
           'deliveryFee', n.delivery_fee,
           'minimumOrderAmount', n.min_order_amount,
           'estimatedMinutes', n.eta_minutes,
           'publicNotes', n.notes
         ) order by n.sort_order, n.name), '[]'::jsonb)
    into v_areas
    from public.neighborhoods n
   where n.store_id = s.id
     and n.is_active
     and not n.is_archived;

  -- Modo de preco de entrega: mesma resolucao do validador v2 (lote 0266).
  select * into v_settings
    from public.store_delivery_pricing_settings
   where store_id = s.id;
  if found and v_settings.mode in ('neighborhood', 'fixed', 'radius') then
    v_mode := v_settings.mode;
  end if;

  if v_mode = 'fixed' then
    v_fixed := jsonb_build_object(
      'deliveryFee', coalesce(v_settings.fixed_fee, 0),
      'minimumOrderAmount', v_settings.fixed_min_order_amount,
      'estimatedMinutes', v_settings.fixed_eta_minutes
    );
  elsif v_mode = 'radius' then
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', b.id,
             'maxDistanceKm', b.max_distance_km,
             'deliveryFee', b.delivery_fee,
             'minimumOrderAmount', b.min_order_amount,
             'estimatedMinutes', b.eta_minutes
           ) order by b.max_distance_km), '[]'::jsonb)
      into v_bands
      from public.store_delivery_radius_bands b
     where b.store_id = s.id and b.is_active;
  end if;

  select md5(
           coalesce(max(x.stamp)::text, '') || ':' ||
           coalesce(count(*)::text, '0') || ':' ||
           s.accepts_delivery::text || ':' || s.accepts_pickup::text
         )
    into v_version
    from (
      select n.updated_at as stamp from public.neighborhoods n
       where n.store_id = s.id and n.is_active and not n.is_archived
      union all
      select st.updated_at from public.stores st where st.id = s.id
      union all
      select cfg.updated_at from public.store_settings cfg where cfg.store_id = s.id
      union all
      select ps.updated_at from public.store_delivery_pricing_settings ps where ps.store_id = s.id
      union all
      select b.updated_at from public.store_delivery_radius_bands b where b.store_id = s.id
    ) x;

  return jsonb_build_object(
    'configurationVersion', v_version,
    'deliveryEnabled', coalesce(s.accepts_delivery, false),
    'pickupEnabled', coalesce(s.accepts_pickup, false),
    'storeIsOpen', coalesce((v_store->>'is_open')::boolean, false),
    'storeName', s.name,
    'defaultPreparationMinutes', coalesce((v_store#>>'{settings,default_prep_minutes}')::int, 30),
    'deliveryPricingMode', v_mode,
    'storeLocationReady', s.latitude is not null and s.longitude is not null,
    'fixedQuote', v_fixed,
    'radiusBands', v_bands,
    'deliveryAreas', case when coalesce(s.accepts_delivery, false) then v_areas else '[]'::jsonb end
  );
end;
$function$;

create or replace function public.list_delivery_neighborhood_distance_candidates(_store_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path='public','private','pg_temp'
as $$
declare _sid uuid:=private.resolve_store(_store_id); _lat numeric; _lon numeric; _rows jsonb;
begin
  perform private.require_permission('store.manage_neighborhoods',_sid);
  select latitude,longitude into _lat,_lon from public.stores where id=_sid;
  if _lat is null or _lon is null then
    return jsonb_build_object('storeLocationReady',false,'storeLatitude',_lat,'storeLongitude',_lon,'items','[]'::jsonb);
  end if;
  with observed as (
    select btrim(coalesce(a.neighborhood_name,'')) name, avg(a.latitude)::numeric lat, avg(a.longitude)::numeric lon,
           count(*)::int sample_count, max(a.last_used_at) last_seen
    from public.customer_addresses a
    where a.store_id=_sid and a.latitude is not null and a.longitude is not null and nullif(btrim(coalesce(a.neighborhood_name,'')),'') is not null
    group by public.normalize_label(a.neighborhood_name), btrim(coalesce(a.neighborhood_name,''))
  ), ranked as (
    select o.*,
      6371 * 2 * asin(sqrt(power(sin(radians((o.lat-_lat)::double precision)/2),2)+cos(radians(_lat::double precision))*cos(radians(o.lat::double precision))*power(sin(radians((o.lon-_lon)::double precision)/2),2))) as distance_km,
      n.id existing_neighborhood_id,n.delivery_fee existing_fee,n.is_active existing_active
    from observed o
    left join public.neighborhoods n on n.store_id=_sid and not n.is_archived and public.normalize_label(n.name)=public.normalize_label(o.name)
  )
  select coalesce(jsonb_agg(jsonb_build_object('name',name,'latitude',lat,'longitude',lon,'distanceKm',round(distance_km::numeric,2),'sampleCount',sample_count,'lastSeenAt',last_seen,'existingNeighborhoodId',existing_neighborhood_id,'existingFee',existing_fee,'existingActive',existing_active,'source','customer_history') order by distance_km,name),'[]'::jsonb) into _rows from ranked;
  return jsonb_build_object('storeLocationReady',true,'storeLatitude',_lat,'storeLongitude',_lon,'items',_rows);
end $$;
