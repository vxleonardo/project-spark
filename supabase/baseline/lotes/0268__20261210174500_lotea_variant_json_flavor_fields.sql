-- LOTE A (melhoria Comandiva) — private.catalog_variant_json passa a expor
-- max_flavors/flavor_parts. Evidencia: a vitrine (storefront_product, lote
-- 0214) ja expoe os dois campos por variante, e o PizzaSimpleBuilder le
-- variant.max_flavors da lista de variantes — sem eles no JSON do catalogo,
-- o builder sempre parte de 1 e a RPC update_variant_flavor_structure nao
-- devolve a estrutura que gravou. Adicao de chaves, compativel com os
-- consumidores atuais do helper.
create or replace function private.catalog_variant_json(_v public.product_variants)
returns jsonb
language sql
stable
set search_path to 'public'
as $function$
  SELECT jsonb_build_object(
    'id', _v.id, 'product_id', _v.product_id, 'name', _v.name, 'price', _v.price,
    'is_default', _v.is_default, 'is_active', _v.is_available, 'is_archived', _v.is_archived,
    'sort_order', _v.sort_order, 'package_quantity', _v.package_quantity,
    'package_unit', _v.package_unit, 'updated_at', _v.updated_at,
    'max_flavors', _v.max_flavors, 'flavor_parts', _v.flavor_parts)
$function$;
