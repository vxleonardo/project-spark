-- LOTE B (melhoria Comandiva) — defeito latente da v1 de fulfillment.
-- public.storefront_validate_fulfillment usava text[] || 'literal' nos 6
-- pontos de erro; neste Postgres isso resolve como concatenacao array||array
-- e quebra com 'malformed array literal' justamente nos caminhos de erro
-- (tipo invalido, AREA_REQUIRED, AREA_UNAVAILABLE, CONFIGURATION_CHANGED).
-- Troca por array_append, como o Lote A fez na v2 (lote 0267). Gerado do
-- pg_get_functiondef ao vivo + substituicao mecanica conferida (6 pontos).

CREATE OR REPLACE FUNCTION public.storefront_validate_fulfillment(_slug text, _fulfillment_type text, _delivery_area_id uuid DEFAULT NULL::uuid, _configuration_version text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_cfg jsonb := public.storefront_fulfillment(_slug);
  v_errors text[] := ARRAY[]::text[];
  v_area jsonb := NULL;
  v_type text := lower(coalesce(_fulfillment_type, ''));
BEGIN
  IF v_cfg IS NULL THEN
    RETURN NULL;
  END IF;

  IF v_type NOT IN ('entrega', 'retirada') THEN
    v_errors := array_append(v_errors, 'FULFILLMENT_INVALID');
  ELSIF v_type = 'entrega' AND NOT (v_cfg->>'deliveryEnabled')::boolean THEN
    v_errors := array_append(v_errors, 'FULFILLMENT_UNAVAILABLE');
  ELSIF v_type = 'retirada' AND NOT (v_cfg->>'pickupEnabled')::boolean THEN
    v_errors := array_append(v_errors, 'FULFILLMENT_UNAVAILABLE');
  END IF;

  IF v_type = 'entrega' THEN
    IF _delivery_area_id IS NULL THEN
      v_errors := array_append(v_errors, 'AREA_REQUIRED');
    ELSE
      SELECT a INTO v_area
        FROM jsonb_array_elements(v_cfg->'deliveryAreas') a
       WHERE (a->>'id')::uuid = _delivery_area_id
       LIMIT 1;
      IF v_area IS NULL THEN
        v_errors := array_append(v_errors, 'AREA_UNAVAILABLE');
      END IF;
    END IF;
  END IF;

  IF _configuration_version IS NOT NULL
     AND _configuration_version <> (v_cfg->>'configurationVersion') THEN
    v_errors := array_append(v_errors, 'CONFIGURATION_CHANGED');
  END IF;

  RETURN jsonb_build_object(
    'isValid', cardinality(v_errors) = 0,
    'configurationVersion', v_cfg->>'configurationVersion',
    'fulfillmentType', CASE WHEN v_type IN ('entrega','retirada') THEN v_type ELSE NULL END,
    'storeIsOpen', (v_cfg->>'storeIsOpen')::boolean,
    'deliveryEnabled', (v_cfg->>'deliveryEnabled')::boolean,
    'pickupEnabled', (v_cfg->>'pickupEnabled')::boolean,
    'deliveryArea', v_area,
    'deliveryFee', CASE WHEN v_area IS NULL THEN NULL ELSE (v_area->>'deliveryFee')::numeric END,
    'minimumOrderAmount', CASE WHEN v_area IS NULL THEN NULL ELSE (v_area->>'minimumOrderAmount')::numeric END,
    'estimatedMinutes', CASE
      WHEN v_area IS NOT NULL THEN (v_area->>'estimatedMinutes')::int
      ELSE (v_cfg->>'defaultPreparationMinutes')::int END,
    'validationErrors', to_jsonb(v_errors)
  );
END;
$function$
;
