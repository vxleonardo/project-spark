-- LOTE A (melhoria Comandiva) — as 7 RPCs do motor de catalogo simples
-- (pizza / combo / opcoes) que os builders de src/catalog/simple chamam e que
-- so existiam no banco antigo. Reconstruidas a partir dos chamadores
-- (assinaturas de src/integrations/supabase/types.ts) seguindo o padrao das
-- RPCs irmaes do catalogo avancado: SECURITY DEFINER, search_path fixo,
-- private.resolve_store + private.require_permission('catalog.*'),
-- validacoes private.assert_* e auditoria private.log_config_audit.

-- ---------------------------------------------------------------------------
-- get_product_engine_profile: perfil de motor do produto (irma de leitura de
-- update_product_engine_profile — mesmo formato de retorno).
-- ---------------------------------------------------------------------------
create or replace function public.get_product_engine_profile(_store_id uuid, _product_id uuid)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _sid uuid := private.resolve_store(_store_id);
  _p public.products;
begin
  perform private.require_permission('catalog.view', _sid);
  select * into _p from public.products
   where id = _product_id and store_id = _sid and not is_archived;
  if not found then raise exception 'PRODUCT_NOT_FOUND' using errcode = 'P0001'; end if;
  return jsonb_build_object(
    'product_id', _p.id,
    'product_type', _p.product_type,
    'capabilities', _p.capabilities,
    'pricing_rules', _p.pricing_rules,
    'engine_version', _p.engine_version
  );
end;
$function$;

-- ---------------------------------------------------------------------------
-- list_combo_catalog_candidates: produtos da loja que podem virar escolha de
-- uma etapa de combo, com as variantes de cada um.
-- ---------------------------------------------------------------------------
create or replace function public.list_combo_catalog_candidates(_store_id uuid, _exclude_product_id uuid default null)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _sid uuid := private.resolve_store(_store_id);
begin
  perform private.require_permission('catalog.view', _sid);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', p.id, 'name', p.name, 'base_price', p.base_price,
             'product_type', p.product_type, 'is_available', p.is_available,
             'variants', coalesce((
               select jsonb_agg(jsonb_build_object(
                        'id', v.id, 'name', v.name, 'price', v.price,
                        'is_default', v.is_default, 'is_available', v.is_available)
                      order by v.sort_order, v.name)
               from public.product_variants v
               where v.product_id = p.id and v.store_id = _sid and not v.is_archived
             ), '[]'::jsonb)
           ) order by p.name)
    from public.products p
    where p.store_id = _sid and not p.is_archived
      and (_exclude_product_id is null or p.id <> _exclude_product_id)
  ), '[]'::jsonb);
end;
$function$;

-- ---------------------------------------------------------------------------
-- create_product_option_group_from_template: cria o grupo (template) ja
-- ligado ao produto, com as regras da etapa (combo_step, flavor, addon...).
-- ---------------------------------------------------------------------------
create or replace function public.create_product_option_group_from_template(
  _store_id uuid, _product_id uuid, _name text, _role text,
  _required boolean, _min integer, _max integer, _included integer,
  _selection_type text default 'unica', _portion_count integer default null,
  _configuration jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _sid uuid := private.resolve_store(_store_id);
  _n text := private.clean_text(_name);
  _g public.option_groups;
  _link public.product_option_groups;
begin
  perform private.require_permission('catalog.create', _sid);
  perform private.assert_product_editable(_sid, _product_id);
  perform private.assert_meaningful_name(_n, 2, 80, 'INVALID_GROUP_NAME');
  perform private.assert_plain_text(_n, 'INVALID_GROUP_NAME');
  if nullif(btrim(coalesce(_role, '')), '') is null or length(_role) > 40 then
    raise exception 'INVALID_GROUP_ROLE' using errcode = 'P0001';
  end if;
  if _included is null or _included < 0 then
    raise exception 'INVALID_INCLUDED_SELECTIONS' using errcode = 'P0001';
  end if;
  if jsonb_typeof(coalesce(_configuration, '{}'::jsonb)) <> 'object' then
    raise exception 'INVALID_CONFIGURATION' using errcode = 'P0001';
  end if;
  perform private.assert_option_group_rules(_selection_type, _min, _max,
                                            _required, 'sum', 'additive', _portion_count);
  if exists (select 1 from public.option_groups g
              where g.store_id = _sid and not g.is_archived
                and public.normalize_label(g.name) = public.normalize_label(_n)) then
    raise exception 'DUPLICATE_GROUP' using errcode = 'P0001';
  end if;

  insert into public.option_groups
    (store_id, name, description, selection_type, is_required, min_selections, max_selections,
     allow_quantity, pricing_strategy, price_effect, portion_count, is_active, sort_order,
     role, configuration, included_selections)
  values (_sid, _n, null, _selection_type::public.option_selection_type, _required,
          _min, _max, _selection_type = 'quantidade',
          'sum'::public.option_group_pricing_strategy,
          'additive'::public.option_group_price_effect, _portion_count, true,
          coalesce((select max(sort_order) + 1 from public.option_groups g where g.store_id = _sid), 0),
          _role, coalesce(_configuration, '{}'::jsonb), _included)
  returning * into _g;

  insert into public.product_option_groups
    (store_id, product_id, option_group_id, is_required, min_selections, max_selections, sort_order, is_active)
  values (_sid, _product_id, _g.id, _required, _min, _max,
          coalesce((select max(sort_order) + 1 from public.product_option_groups pog
                     where pog.product_id = _product_id and pog.store_id = _sid), 0), true)
  returning * into _link;

  perform private.log_config_audit(_sid, 'catalog.option_group.created_from_template', 'option_groups', _g.id,
                                   array['name', 'role', 'selection_type', 'included_selections']);
  return private.catalog_option_group_json(_g) || jsonb_build_object(
    'link_id', _link.id, 'link_sort_order', _link.sort_order, 'link_is_active', _link.is_active);
end;
$function$;

-- ---------------------------------------------------------------------------
-- create_combo_choice: item de grupo ligado a outro produto (a "escolha" da
-- etapa do combo), com diferenca de preco sobre o preco base.
-- ---------------------------------------------------------------------------
create or replace function public.create_combo_choice(
  _store_id uuid, _group_id uuid, _name text, _linked_product_id uuid,
  _linked_variant_id uuid default null, _price_difference numeric default 0
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _sid uuid := private.resolve_store(_store_id);
  _n text := private.clean_text(_name);
  _row public.option_items;
begin
  perform private.require_permission('catalog.create', _sid);
  if not exists (select 1 from public.option_groups g
                  where g.id = _group_id and g.store_id = _sid and not g.is_archived) then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.products p
                  where p.id = _linked_product_id and p.store_id = _sid and not p.is_archived) then
    raise exception 'LINKED_PRODUCT_NOT_FOUND' using errcode = 'P0001';
  end if;
  if _linked_variant_id is not null and not exists (
       select 1 from public.product_variants v
        where v.id = _linked_variant_id and v.product_id = _linked_product_id
          and v.store_id = _sid and not v.is_archived) then
    raise exception 'LINKED_VARIANT_NOT_FOUND' using errcode = 'P0001';
  end if;
  perform private.assert_meaningful_name(_n, 1, 120, 'INVALID_ITEM_NAME');
  perform private.assert_plain_text(_n, 'INVALID_ITEM_NAME');
  if _price_difference is null or _price_difference < 0 or scale(_price_difference) > 2 then
    raise exception 'INVALID_PRICE' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.option_items i
              where i.option_group_id = _group_id and i.store_id = _sid and not i.is_archived
                and public.normalize_label(i.name) = public.normalize_label(_n)) then
    raise exception 'DUPLICATE_ITEM' using errcode = 'P0001';
  end if;

  insert into public.option_items
    (store_id, option_group_id, name, description, additional_price, max_quantity,
     is_available, sort_order, linked_product_id, linked_variant_id)
  values (_sid, _group_id, _n, null, _price_difference, 1, true,
          coalesce((select max(sort_order) + 1 from public.option_items i
                     where i.option_group_id = _group_id and i.store_id = _sid), 0),
          _linked_product_id, _linked_variant_id)
  returning * into _row;

  perform private.log_config_audit(_sid, 'catalog.option_item.combo_choice_created', 'option_items', _row.id,
                                   array['name', 'additional_price', 'linked_product_id', 'linked_variant_id']);
  return private.catalog_option_item_json(_row);
end;
$function$;

-- ---------------------------------------------------------------------------
-- update_option_group_engine: campos de motor do grupo (role, selecoes
-- incluidas e configuracao) sem tocar nas regras comerciais do grupo.
-- ---------------------------------------------------------------------------
create or replace function public.update_option_group_engine(
  _store_id uuid, _id uuid, _role text, _included_selections integer,
  _configuration jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _sid uuid := private.resolve_store(_store_id);
  _row public.option_groups;
begin
  perform private.require_permission('catalog.update', _sid);
  select * into _row from public.option_groups g where g.id = _id and g.store_id = _sid for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;
  if _row.is_archived then raise exception 'GROUP_ARCHIVED' using errcode = 'P0001'; end if;
  if nullif(btrim(coalesce(_role, '')), '') is null or length(_role) > 40 then
    raise exception 'INVALID_GROUP_ROLE' using errcode = 'P0001';
  end if;
  if _included_selections is null or _included_selections < 0 then
    raise exception 'INVALID_INCLUDED_SELECTIONS' using errcode = 'P0001';
  end if;
  if jsonb_typeof(coalesce(_configuration, '{}'::jsonb)) <> 'object' then
    raise exception 'INVALID_CONFIGURATION' using errcode = 'P0001';
  end if;

  update public.option_groups
     set role = _role,
         included_selections = _included_selections,
         configuration = coalesce(configuration, '{}'::jsonb) || coalesce(_configuration, '{}'::jsonb),
         updated_at = now()
   where id = _id and store_id = _sid
  returning * into _row;

  perform private.log_config_audit(_sid, 'catalog.option_group.engine_updated', 'option_groups', _id,
                                   array['role', 'included_selections', 'configuration']);
  return private.catalog_option_group_json(_row);
end;
$function$;

-- ---------------------------------------------------------------------------
-- update_variant_flavor_structure: estrutura de sabores de um tamanho
-- (max_flavors / flavor_parts), com trava otimista igual as irmas.
-- ---------------------------------------------------------------------------
create or replace function public.update_variant_flavor_structure(
  _store_id uuid, _id uuid, _max_flavors integer,
  _flavor_parts integer default null, _expected_updated_at timestamp with time zone default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _sid uuid := private.resolve_store(_store_id);
  _row public.product_variants;
begin
  perform private.require_permission('catalog.update', _sid);
  select * into _row from public.product_variants v where v.id = _id and v.store_id = _sid for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;
  if _row.is_archived then raise exception 'VARIANT_ARCHIVED' using errcode = 'P0001'; end if;
  perform private.assert_version(_expected_updated_at, _row.updated_at);
  if _max_flavors is null or _max_flavors < 1 or _max_flavors > 12 then
    raise exception 'INVALID_MAX_FLAVORS' using errcode = 'P0001';
  end if;
  if _flavor_parts is not null and (_flavor_parts < 1 or _flavor_parts > 12) then
    raise exception 'INVALID_FLAVOR_PARTS' using errcode = 'P0001';
  end if;

  update public.product_variants
     set max_flavors = _max_flavors,
         flavor_parts = coalesce(_flavor_parts, flavor_parts),
         updated_at = now()
   where id = _id and store_id = _sid
  returning * into _row;

  perform private.log_config_audit(_sid, 'catalog.variant.flavor_structure_updated', 'product_variants', _id,
                                   array['max_flavors', 'flavor_parts']);
  return private.catalog_variant_json(_row);
end;
$function$;

-- ---------------------------------------------------------------------------
-- upsert_product_variant_group_rule: regra do grupo para um tamanho
-- especifico (min/max/incluidas proprios da variante).
-- ---------------------------------------------------------------------------
create or replace function public.upsert_product_variant_group_rule(
  _store_id uuid, _product_id uuid, _product_variant_id uuid, _option_group_id uuid,
  _min_selections integer default null, _max_selections integer default null,
  _included_selections integer default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _sid uuid := private.resolve_store(_store_id);
  _g public.option_groups;
  _row public.product_variant_group_rules;
  _min integer := coalesce(_min_selections, 0);
  _max integer := _max_selections;
  _inc integer := coalesce(_included_selections, 0);
begin
  perform private.require_permission('catalog.update', _sid);
  if not exists (select 1 from public.products p
                  where p.id = _product_id and p.store_id = _sid and not p.is_archived) then
    raise exception 'PRODUCT_NOT_FOUND' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.product_variants v
                  where v.id = _product_variant_id and v.product_id = _product_id
                    and v.store_id = _sid and not v.is_archived) then
    raise exception 'VARIANT_NOT_FOUND' using errcode = 'P0001';
  end if;
  select * into _g from public.option_groups g where g.id = _option_group_id and g.store_id = _sid;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.product_option_groups pog
                  where pog.product_id = _product_id and pog.option_group_id = _option_group_id
                    and pog.store_id = _sid and not pog.is_archived) then
    raise exception 'GROUP_NOT_ATTACHED' using errcode = 'P0001';
  end if;
  _max := coalesce(_max, _g.max_selections);
  if _min < 0 or _max < _min or _inc < 0 then
    raise exception 'INVALID_VARIANT_GROUP_RULE' using errcode = 'P0001';
  end if;

  insert into public.product_variant_group_rules
    (store_id, product_id, product_variant_id, option_group_id,
     min_selections, max_selections, included_selections)
  values (_sid, _product_id, _product_variant_id, _option_group_id, _min, _max, _inc)
  on conflict (product_variant_id, option_group_id) do update
    set min_selections = excluded.min_selections,
        max_selections = excluded.max_selections,
        included_selections = excluded.included_selections,
        updated_at = now()
  returning * into _row;

  perform private.log_config_audit(_sid, 'catalog.variant_group_rule.upserted', 'product_variant_group_rules', _row.id,
                                   array['min_selections', 'max_selections', 'included_selections']);
  return to_jsonb(_row);
end;
$function$;

-- Grants no padrao das irmas do catalogo (authenticated + service_role).
revoke all on function public.get_product_engine_profile(uuid, uuid) from public, anon;
revoke all on function public.list_combo_catalog_candidates(uuid, uuid) from public, anon;
revoke all on function public.create_product_option_group_from_template(uuid, uuid, text, text, boolean, integer, integer, integer, text, integer, jsonb) from public, anon;
revoke all on function public.create_combo_choice(uuid, uuid, text, uuid, uuid, numeric) from public, anon;
revoke all on function public.update_option_group_engine(uuid, uuid, text, integer, jsonb) from public, anon;
revoke all on function public.update_variant_flavor_structure(uuid, uuid, integer, integer, timestamp with time zone) from public, anon;
revoke all on function public.upsert_product_variant_group_rule(uuid, uuid, uuid, uuid, integer, integer, integer) from public, anon;

grant execute on function public.get_product_engine_profile(uuid, uuid) to authenticated, service_role;
grant execute on function public.list_combo_catalog_candidates(uuid, uuid) to authenticated, service_role;
grant execute on function public.create_product_option_group_from_template(uuid, uuid, text, text, boolean, integer, integer, integer, text, integer, jsonb) to authenticated, service_role;
grant execute on function public.create_combo_choice(uuid, uuid, text, uuid, uuid, numeric) to authenticated, service_role;
grant execute on function public.update_option_group_engine(uuid, uuid, text, integer, jsonb) to authenticated, service_role;
grant execute on function public.update_variant_flavor_structure(uuid, uuid, integer, integer, timestamp with time zone) to authenticated, service_role;
grant execute on function public.upsert_product_variant_group_rule(uuid, uuid, uuid, uuid, integer, integer, integer) to authenticated, service_role;
