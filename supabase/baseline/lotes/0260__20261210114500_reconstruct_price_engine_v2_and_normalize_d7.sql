-- =====================================================================
-- LOTE 0260 — D7 (dependencias de runtime): motor _v2 + normalize
-- =====================================================================
-- A fumaca do lote 0259 expôs que a cadeia de precos do checkout tambem
-- depende de DUAS funcoes so-remoto, chamadas pela migration versionada
-- 20260820002400 (lote 0169) e nunca criadas em migration nenhuma:
--   * private.calculate_configured_product_price_v2 — o motor de precos
--     anterior, renomeado no remoto quando as camadas _v3 (preco medido)
--     e calculate (validacao de sabores) foram criadas por cima dele.
--     Reconstruido aqui com o corpo integral do motor canonico da
--     Fase 10 (20260731034454, linhas 16-282), cujo contrato de retorno
--     (base_price, base_total, replacement_group_total,
--     additive_groups_total, final_unit_price, final_total,
--     validation_errors) e EXATAMENTE o que _v3 consome.
--   * private.normalize_configured_selections — pre-processador das
--     selecoes agrupadas; sem corpo conhecido, reconstruido como
--     canonicalizacao estrutural conservadora (ver comentario inline).
-- Sem estas duas, private.calculate_configured_product_price falha em
-- runtime e o checkout inteiro (lote 0259) nao executa — sao, portanto,
-- parte inseparavel da prova do D7. Detalhes em
-- d7-storefront-submit-order.md.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Colunas de products que so existiam no remoto (mesma familia dos
-- defeitos D9/D14, forma extraida de src/integrations/supabase/types.ts,
-- que foi gerado do banco real): pricing_rules/capabilities (Json),
-- engine_version (number), product_type (string) — todas NOT NULL no
-- schema real. Defaults decididos: '{}'::jsonb, '{}'::jsonb, 1 (a funcao
-- de template de 20260820004600 promove para engine_version=2 ao aplicar
-- perfil de motor; linhas pre-existentes sao, portanto, versao 1) e
-- 'standard' para product_type (rotulo apenas lido/devolvido pelo codigo
-- versionado; nenhuma comparacao com literais existe nas migrations).
-- Sem estas colunas, _v3 e o catalogo publico falham em runtime.
-- ---------------------------------------------------------------------
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS pricing_rules jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS capabilities jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS engine_version integer NOT NULL DEFAULT 1;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS product_type text NOT NULL DEFAULT 'standard';

CREATE OR REPLACE FUNCTION private.calculate_configured_product_price_v2(
  _store_id   uuid,
  _product_id uuid,
  _variant_id uuid,
  _quantity   numeric,
  _selections jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = public, private, pg_temp
AS $$
DECLARE
  _p            public.products;
  _v            public.product_variants;
  _qty          numeric := coalesce(_quantity, 1);
  _errors       text[] := ARRAY[]::text[];
  _base_unit    numeric := 0;
  _base_total   numeric := 0;
  _replace_tot  numeric;
  _additive_tot numeric := 0;
  _final_unit   numeric := 0;
  _final_total  numeric := 0;
  _breakdown    jsonb := '[]'::jsonb;
  _sel          jsonb;
  _g            record;
  _link         record;
  _items        jsonb;
  _item         jsonb;
  _it           record;
  _iqty         numeric;
  _price        numeric;
  _count_items  int;
  _sum_qty      numeric;
  _group_value  numeric;
  _acc_num      numeric;
  _acc_den      numeric;
  _max_price    numeric;
  _seen         uuid[];
  _has_variants boolean;
  _replace_seen boolean := false;
BEGIN
  SELECT * INTO _p FROM public.products p
   WHERE p.id = _product_id AND p.store_id = _store_id AND NOT p.is_archived;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('validation_errors', to_jsonb(ARRAY['PRODUCT_NOT_FOUND']));
  END IF;

  IF _selections IS NULL OR jsonb_typeof(_selections) <> 'array' THEN
    _selections := '[]'::jsonb;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.product_variants pv
     WHERE pv.product_id = _p.id AND pv.store_id = _store_id
       AND pv.is_available AND NOT pv.is_archived
  ) INTO _has_variants;

  IF _variant_id IS NOT NULL THEN
    SELECT * INTO _v FROM public.product_variants pv
     WHERE pv.id = _variant_id AND pv.store_id = _store_id AND pv.product_id = _p.id
       AND pv.is_available AND NOT pv.is_archived;
    IF NOT FOUND THEN _errors := _errors || 'VARIANT_INVALID'; END IF;
  ELSIF _has_variants THEN
    SELECT * INTO _v FROM public.product_variants pv
     WHERE pv.product_id = _p.id AND pv.store_id = _store_id
       AND pv.is_available AND NOT pv.is_archived AND pv.is_default
     LIMIT 1;
    IF NOT FOUND THEN _errors := _errors || 'VARIANT_REQUIRED'; END IF;
  END IF;

  IF _p.sale_mode = 'fixed_package' AND _v.id IS NULL THEN
    _errors := _errors || 'PACKAGE_REQUIRED';
  END IF;

  -- Quantidade
  IF _qty IS NULL OR _qty <= 0 THEN
    _errors := _errors || 'QUANTITY_INVALID';
    _qty := coalesce(_p.minimum_quantity, 1);
  ELSE
    IF _p.sale_mode IN ('unit', 'fixed_package') AND scale(_qty) > 0 THEN
      _errors := _errors || 'QUANTITY_INVALID';
    END IF;
    IF _qty < _p.minimum_quantity THEN
      _errors := _errors || 'QUANTITY_BELOW_MINIMUM';
    ELSIF _p.quantity_step > 0 AND mod(_qty - _p.minimum_quantity, _p.quantity_step) <> 0 THEN
      _errors := _errors || 'QUANTITY_STEP_INVALID';
    END IF;
  END IF;

  -- Preço base
  IF _p.sale_mode = 'measured' THEN
    _base_unit  := _p.base_price;
    _base_total := private.money(_p.base_price * _qty);
  ELSE
    _base_unit  := coalesce(_v.price, _p.base_price);
    _base_total := private.money(_base_unit * _qty);
  END IF;

  -- Grupos vinculados ao produto
  FOR _link IN
    SELECT pog.*, og.name, og.selection_type, og.is_required, og.pricing_strategy,
           og.price_effect, og.portion_count, og.min_selections AS g_min,
           og.max_selections AS g_max
      FROM public.product_option_groups pog
      JOIN public.option_groups og
        ON og.id = pog.option_group_id AND og.store_id = pog.store_id
     WHERE pog.product_id = _p.id AND pog.store_id = _store_id
       AND pog.is_active AND NOT pog.is_archived
       AND og.is_active AND NOT og.is_archived
     ORDER BY pog.sort_order, og.name, og.id
  LOOP
    _sel := NULL;
    SELECT s INTO _sel
      FROM jsonb_array_elements(_selections) s
     WHERE (s ->> 'group_id')::text = _link.option_group_id::text
     LIMIT 1;

    _items := coalesce(_sel -> 'items', '[]'::jsonb);
    IF jsonb_typeof(_items) <> 'array' THEN _items := '[]'::jsonb; END IF;

    _count_items := 0;
    _sum_qty     := 0;
    _acc_num     := 0;
    _acc_den     := 0;
    _max_price   := NULL;
    _seen        := ARRAY[]::uuid[];
    _group_value := 0;

    FOR _item IN SELECT value FROM jsonb_array_elements(_items) AS t(value)
    LOOP
      IF (_item ->> 'item_id') IS NULL THEN
        _errors := _errors || 'OPTION_INVALID';
        CONTINUE;
      END IF;

      SELECT * INTO _it FROM public.option_items oi
       WHERE oi.id = (_item ->> 'item_id')::uuid
         AND oi.store_id = _store_id
         AND oi.option_group_id = _link.option_group_id
         AND oi.is_available AND NOT oi.is_archived;
      IF NOT FOUND THEN
        _errors := _errors || 'OPTION_INVALID';
        CONTINUE;
      END IF;

      IF _it.id = ANY (_seen) THEN
        _errors := _errors || 'OPTION_DUPLICATED';
        CONTINUE;
      END IF;
      _seen := _seen || _it.id;

      _iqty := coalesce(nullif(_item ->> 'quantity', '')::numeric, 1);
      IF _iqty <= 0 OR scale(_iqty) > 0 THEN
        _errors := _errors || 'OPTION_QUANTITY_INVALID';
        CONTINUE;
      END IF;
      IF _link.selection_type <> 'quantidade' AND _link.portion_count IS NULL AND _iqty <> 1 THEN
        _errors := _errors || 'OPTION_QUANTITY_INVALID';
        _iqty := 1;
      END IF;
      IF _iqty > _it.max_quantity AND (_link.selection_type = 'quantidade' OR _link.portion_count IS NOT NULL) THEN
        _errors := _errors || 'OPTION_QUANTITY_ABOVE_MAX';
      END IF;

      -- Preço efetivo: específico da variação quando existir
      _price := NULL;
      IF _v.id IS NOT NULL THEN
        SELECT pp.price INTO _price
          FROM public.product_variant_option_item_prices pp
         WHERE pp.store_id = _store_id
           AND pp.product_variant_id = _v.id
           AND pp.option_item_id = _it.id;
      END IF;
      _price := coalesce(_price, _it.additional_price);

      _count_items := _count_items + 1;
      _sum_qty     := _sum_qty + _iqty;
      _acc_num     := _acc_num + (_price * _iqty);
      _acc_den     := _acc_den + _iqty;
      _max_price   := greatest(coalesce(_max_price, _price), _price);
    END LOOP;

    -- Coerência de seleção
    IF _link.portion_count IS NOT NULL THEN
      IF _count_items > 0 AND _sum_qty <> _link.portion_count THEN
        _errors := _errors || 'PORTIONS_INCOMPLETE';
      END IF;
    END IF;

    IF _link.selection_type = 'quantidade' THEN
      IF _sum_qty < coalesce(_link.min_selections, _link.g_min) THEN
        IF _link.is_required OR _sum_qty > 0 THEN _errors := _errors || 'SELECTION_BELOW_MINIMUM'; END IF;
      END IF;
      IF _sum_qty > coalesce(_link.max_selections, _link.g_max) THEN
        _errors := _errors || 'SELECTION_ABOVE_MAXIMUM';
      END IF;
    ELSE
      IF _count_items < coalesce(_link.min_selections, _link.g_min) THEN
        IF _link.is_required OR _count_items > 0 THEN _errors := _errors || 'SELECTION_BELOW_MINIMUM'; END IF;
      END IF;
      IF _count_items > coalesce(_link.max_selections, _link.g_max) THEN
        _errors := _errors || 'SELECTION_ABOVE_MAXIMUM';
      END IF;
    END IF;

    IF _count_items = 0 THEN
      CONTINUE;
    END IF;

    _group_value := CASE _link.pricing_strategy
      WHEN 'sum'           THEN _acc_num
      WHEN 'highest_price' THEN coalesce(_max_price, 0)
      WHEN 'average_price' THEN CASE WHEN _acc_den > 0 THEN _acc_num / _acc_den ELSE 0 END
      ELSE _acc_num
    END;
    _group_value := private.money(_group_value);

    IF _link.price_effect = 'replace_base' THEN
      IF _replace_seen THEN
        _errors := _errors || 'MULTIPLE_REPLACE_BASE';
      ELSE
        _replace_seen := true;
        _replace_tot  := _group_value;
      END IF;
    ELSE
      _additive_tot := _additive_tot + _group_value;
    END IF;

    _breakdown := _breakdown || jsonb_build_object(
      'group_id', _link.option_group_id,
      'group_name', _link.name,
      'pricing_strategy', _link.pricing_strategy,
      'price_effect', _link.price_effect,
      'selected_items', _count_items,
      'selected_quantity', _sum_qty,
      'value', _group_value
    );
  END LOOP;

  IF _p.sale_mode = 'measured' THEN
    _final_unit  := coalesce(_replace_tot, _base_unit);
    _base_total  := private.money(_final_unit * _qty);
    _final_total := private.money(_base_total + _additive_tot);
  ELSE
    _final_unit  := private.money(coalesce(_replace_tot, _base_unit) + _additive_tot);
    _base_total  := private.money(coalesce(_replace_tot, _base_unit) * _qty);
    _final_total := private.money(_final_unit * _qty);
  END IF;

  RETURN jsonb_build_object(
    'product_id', _p.id,
    'variant_id', _v.id,
    'sale_mode', _p.sale_mode,
    'measurement_unit', _p.measurement_unit,
    'quantity', _qty,
    'base_price', _base_unit,
    'base_total', _base_total,
    'replacement_group_total', _replace_tot,
    'additive_groups_total', private.money(_additive_tot),
    'final_unit_price', _final_unit,
    'final_total', CASE WHEN array_length(_errors, 1) IS NULL THEN _final_total ELSE NULL END,
    'breakdown', _breakdown,
    'validation_errors', to_jsonb(_errors)
  );
END;
$$;

REVOKE ALL ON FUNCTION private.calculate_configured_product_price_v2(uuid, uuid, uuid, numeric, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.calculate_configured_product_price_v2(uuid, uuid, uuid, numeric, jsonb) TO service_role;

COMMENT ON FUNCTION private.calculate_configured_product_price_v2(uuid, uuid, uuid, numeric, jsonb) IS
  'Motor canonico de precos (Fase 10) sob o nome _v2 (reconstruido no baseline, dependencia D7): corpo de 20260731034454 renomeado, como o remoto fez ao criar as camadas _v3/calculate em 20260820002400.';

CREATE OR REPLACE FUNCTION private.normalize_configured_selections(
  _store_id uuid,
  _selections jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE
  _out jsonb;
BEGIN
  -- Canonicalizacao ESTRUTURAL (decisao documentada no relatorio D7):
  -- funde grupos repetidos e itens repetidos somando quantidades, descarta
  -- entradas sem group_id/item_id ou com quantidade total <= 0, preenche
  -- quantity ausente com 1 e ordena de forma deterministica. Para entradas
  -- bem-formadas (o formato agrupado canonico) e identidade em conteudo.
  -- A validacao de negocio (grupo/item existe, limites, precos) continua
  -- sendo do motor _v2 — esta funcao nao aceita nem recusa negocio.
  IF _selections IS NULL OR jsonb_typeof(_selections) <> 'array' THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT coalesce(jsonb_agg(s.grp ORDER BY s.grp->>'group_id'), '[]'::jsonb)
    INTO _out
    FROM (
      SELECT jsonb_build_object(
               'group_id', m.group_id,
               'items', jsonb_agg(
                 jsonb_build_object('item_id', m.item_id, 'quantity', m.qty)
                 ORDER BY m.item_id)
             ) AS grp
        FROM (
          SELECT nullif(entry->>'group_id', '') AS group_id,
                 nullif(item->>'item_id', '') AS item_id,
                 sum(greatest(coalesce(nullif(item->>'quantity', '')::numeric, 1), 0)) AS qty
            FROM jsonb_array_elements(_selections) AS entry
            CROSS JOIN LATERAL jsonb_array_elements(
              CASE WHEN jsonb_typeof(coalesce(entry->'items', '[]'::jsonb)) = 'array'
                   THEN entry->'items' ELSE '[]'::jsonb END
            ) AS item
           GROUP BY 1, 2
        ) m
       WHERE m.group_id IS NOT NULL AND m.item_id IS NOT NULL AND m.qty > 0
       GROUP BY m.group_id
    ) s;

  RETURN coalesce(_out, '[]'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION private.normalize_configured_selections(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.normalize_configured_selections(uuid, jsonb) TO service_role;

COMMENT ON FUNCTION private.normalize_configured_selections(uuid, jsonb) IS
  'Canonicalizacao estrutural das selecoes agrupadas antes do motor de precos (reconstruida no baseline, dependencia D7): funde duplicados somando quantidades, descarta entradas vazias, ordena. Sem regra de negocio.';
