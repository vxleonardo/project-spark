-- Lote C2-P02 (Programa Perfeicao, Ciclo 2) — recria a funcao
-- private.assert_shark_capabilities(jsonb), chamada pelos lotes 0174/0185
-- mas NUNCA definida no baseline (mesma classe do defeito do lote 0294).
--
-- Cadeia quebrada (provada no app publicado pelo E2E completo de
-- 10-11/12/2026): criar produto pela UI chama
--   public.create_product_from_template (lote 0185)
--     -> public.update_product_engine_profile (lote 0174)
--       -> private.assert_shark_capabilities(_capabilities)
-- e TODA criacao de produto falha com
--   42883: function private.assert_shark_capabilities(jsonb) does not exist
-- (PostgREST devolve 404 para a RPC). Nenhum produto novo pode ser criado.
--
-- Reconstrucao a partir do uso (nada inventado):
--   * O argumento e o jsonb `capabilities` do produto: mapa
--     chave -> boolean (tipo `Record<string, boolean>` no cliente,
--     src/catalog/product-templates.ts), gravado em products.capabilities
--     pelo lote 0174.
--   * O catalogo de chaves e FECHADO, na mesma filosofia do
--     public.app_permission (lote 0008: "nenhuma permissao pode ser
--     inventada pelo cliente"). As 35 chaves abaixo sao TODAS as que
--     aparecem em templates de produto do baseline (sementes dos perfis
--     de categoria, lotes 0065/0192) e no cliente — varredura completa:
--     add_ons, beverage_experience, beverages, bread, burger_experience,
--     catalog_experience, combo_steps, containers, creams, crust,
--     doneness, dough, flavors, fruits, ice, icecream_experience,
--     included_choices, kits, meal_experience, measured, multi_flavor,
--     packages, pastry_experience, portions, proteins, removals, sauces,
--     sides, sizes, stock, supports_options, toppings, variants, volume.
--   * Valor precisa ser boolean (true OU false — o tipo do cliente e
--     boolean; as sementes usam true, mas false e representacao valida
--     de "desligado" e nao pode quebrar quem grava o mapa completo).
--   * Erros seguem a convencao das irmaes private.assert_* (lote 0013) e
--     do chamador imediato: excecao 'INVALID_CAPABILITIES' com
--     errcode P0001 (o create_product_from_template ja usa esse codigo
--     para o mesmo objeto quando ele nao e um objeto jsonb).
--   * NULL retorna sem erro, como private.assert_plain_text (os
--     chamadores ja fazem coalesce para '{}').
--   * Sem grants: schema private nao e exposto; quem chama sao funcoes
--     SECURITY DEFINER (0174/0185), como as demais private.assert_*.

create or replace function private.assert_shark_capabilities(_capabilities jsonb)
returns void
language plpgsql
immutable
set search_path to 'public', 'pg_temp'
as $$
declare
  _key text;
  _value jsonb;
begin
  if _capabilities is null then return; end if;

  if jsonb_typeof(_capabilities) <> 'object' then
    raise exception 'INVALID_CAPABILITIES' using errcode = 'P0001';
  end if;

  for _key, _value in select key, value from jsonb_each(_capabilities)
  loop
    if _key <> all (array[
      'add_ons','beverage_experience','beverages','bread','burger_experience',
      'catalog_experience','combo_steps','containers','creams','crust',
      'doneness','dough','flavors','fruits','ice','icecream_experience',
      'included_choices','kits','meal_experience','measured','multi_flavor',
      'packages','pastry_experience','portions','proteins','removals','sauces',
      'sides','sizes','stock','supports_options','toppings','variants','volume'
    ]) then
      raise exception 'INVALID_CAPABILITIES' using
        errcode = 'P0001',
        detail = jsonb_build_object('unknown_capability', _key)::text;
    end if;

    if jsonb_typeof(_value) <> 'boolean' then
      raise exception 'INVALID_CAPABILITIES' using
        errcode = 'P0001',
        detail = jsonb_build_object('non_boolean_capability', _key)::text;
    end if;
  end loop;
end;
$$;

comment on function private.assert_shark_capabilities(jsonb) is
  'Valida o mapa de capabilities do produto (catalogo fechado de chaves, valores booleanos). Recriada no lote 0295 — os lotes 0174/0185 a chamavam sem ela existir, o que bloqueava toda criacao de produto (42883).';
