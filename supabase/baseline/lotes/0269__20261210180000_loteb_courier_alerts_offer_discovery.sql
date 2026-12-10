-- LOTE B (melhoria Comandiva) — descoberta de ofertas do entregador (EN-1).
-- 1) private.get_my_courier_alerts: o filtro status='pendente' era impossivel
--    (entrega pendente nao tem entregador; atribuida e o estado que aguarda
--    aceite). Passa a filtrar status='atribuida' e expoe entity_id (contrato
--    que o front CourierAlerts espera).
-- 2) public.get_my_courier_alerts: wrapper exposto ao PostgREST (a funcao so
--    existia no schema private, inacessivel ao cliente). Grants minimos:
--    authenticated (o proprio entregador, resolvido por auth.uid() dentro da
--    funcao) + service_role. Gerado do pg_get_functiondef ao vivo + diff minimo.

CREATE OR REPLACE FUNCTION private.get_my_courier_alerts()
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    _courier_id uuid;
    _new_assignments json;
BEGIN
    SELECT id INTO _courier_id FROM public.couriers WHERE user_id = auth.uid() LIMIT 1;
    IF _courier_id IS NULL THEN RETURN '{"new_assignments": []}'::json; END IF;

    SELECT json_agg(t) INTO _new_assignments
    FROM (
        SELECT 
            id as delivery_id,
            id as entity_id,
            'new_assignment' as type,
            'critical' as severity,
            created_at,
            version
        FROM public.deliveries
        WHERE courier_id = _courier_id
          AND status = 'atribuida'
    ) t;

    RETURN json_build_object(
        'new_assignments', COALESCE(_new_assignments, '[]'::json)
    );
END;
$function$
;
create function public.get_my_courier_alerts()
returns json
language sql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $wrapper$
  select private.get_my_courier_alerts()
$wrapper$;

revoke all on function public.get_my_courier_alerts() from public;
grant execute on function public.get_my_courier_alerts() to authenticated, service_role;
