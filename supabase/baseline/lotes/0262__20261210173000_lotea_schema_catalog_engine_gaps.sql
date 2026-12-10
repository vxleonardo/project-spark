-- LOTE A (melhoria Comandiva) — schema que o motor de catalogo simples espera.
-- Evidencia: public.storefront_product (lote 0214, vigente no banco) le
-- option_groups.included_selections e option_items.linked_product_id /
-- linked_variant_id, colunas que so existiam no banco antigo; e nao existe
-- tabela para a regra por variante (upsert_product_variant_group_rule).
-- Este lote adiciona as pecas de schema, sem tocar em dados existentes.

alter table public.option_groups
  add column if not exists included_selections integer not null default 0;

do $g$ begin
  if not exists (select 1 from pg_constraint where conname = 'option_groups_included_selections_nonneg') then
    alter table public.option_groups
      add constraint option_groups_included_selections_nonneg check (included_selections >= 0);
  end if;
end $g$;

alter table public.option_items
  add column if not exists linked_product_id uuid references public.products(id) on delete set null,
  add column if not exists linked_variant_id uuid references public.product_variants(id) on delete set null;

create table if not exists public.product_variant_group_rules (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  product_variant_id uuid not null references public.product_variants(id) on delete cascade,
  option_group_id uuid not null references public.option_groups(id) on delete cascade,
  min_selections integer not null default 0,
  max_selections integer not null default 1,
  included_selections integer not null default 0,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  constraint product_variant_group_rules_range check (
    min_selections >= 0 and max_selections >= min_selections and included_selections >= 0
  )
);

create unique index if not exists product_variant_group_rules_variant_group_uidx
  on public.product_variant_group_rules (product_variant_id, option_group_id);

create index if not exists product_variant_group_rules_product_idx
  on public.product_variant_group_rules (store_id, product_id);

alter table public.product_variant_group_rules enable row level security;

-- Os helpers de JSON do catalogo passam a expor os campos que os builders
-- simples e a vitrine consomem (role, included_selections, linked_*).
create or replace function private.catalog_option_group_json(_g public.option_groups)
returns jsonb
language sql
stable
set search_path to 'public'
as $function$
  SELECT jsonb_build_object(
    'id', _g.id, 'name', _g.name, 'description', _g.description,
    'selection_type', _g.selection_type, 'is_required', _g.is_required,
    'min_selections', _g.min_selections, 'max_selections', _g.max_selections,
    'included_selections', _g.included_selections,
    'role', _g.role, 'configuration', _g.configuration,
    'pricing_strategy', _g.pricing_strategy, 'price_effect', _g.price_effect,
    'portion_count', _g.portion_count, 'is_active', _g.is_active,
    'is_archived', _g.is_archived, 'sort_order', _g.sort_order, 'updated_at', _g.updated_at,
    'linked_product_count', (SELECT count(*) FROM public.product_option_groups pog
                              WHERE pog.option_group_id = _g.id AND pog.store_id = _g.store_id
                                AND NOT pog.is_archived),
    'items', coalesce((SELECT jsonb_agg(private.catalog_option_item_json(i)
                                ORDER BY i.is_archived, i.sort_order, i.name, i.id)
                         FROM public.option_items i
                        WHERE i.option_group_id = _g.id AND i.store_id = _g.store_id), '[]'::jsonb))
$function$;

create or replace function private.catalog_option_item_json(_i public.option_items)
returns jsonb
language sql
stable
set search_path to 'public'
as $function$
  SELECT jsonb_build_object(
    'id', _i.id, 'option_group_id', _i.option_group_id, 'name', _i.name,
    'description', _i.description, 'additional_price', _i.additional_price,
    'max_quantity', _i.max_quantity, 'is_active', _i.is_available,
    'is_archived', _i.is_archived, 'sort_order', _i.sort_order, 'updated_at', _i.updated_at,
    'linked_product_id', _i.linked_product_id, 'linked_variant_id', _i.linked_variant_id)
$function$;
