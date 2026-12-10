-- LOTE B (melhoria Comandiva) — motivo de recusa estruturado e visivel (EN-4).
-- A private.courier_delivery_action ja aceitava _note (validado como
-- _clean_note), mas o ramo 'decline' descartava o texto: persistia so o
-- reason_code. Agora a nota da recusa e gravada em delivery_events.description
-- e no contexto do audit_logs (reasonNote). Gerado do pg_get_functiondef ao
-- vivo + diff minimo (2 pontos, so no ramo decline).
-- A public.decline_my_delivery_assignment ganha o parametro opcional
-- _reason_note (fim da assinatura; chamadas nomeadas antigas seguem validas) e
-- o repassa a acao privada. A assinatura antiga e removida (DROP) para nao
-- deixar overload ambiguo no PostgREST.
-- public.get_store_delivery_assignment expoe 'note' (description do evento) no
-- historico da atribuicao — e assim que a loja le o motivo completo da recusa.

CREATE OR REPLACE FUNCTION private.courier_delivery_action(_action text, _delivery_id uuid, _expected_version integer, _idempotency_key text, _reason_code text DEFAULT NULL::text, _note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _cid uuid; _sid uuid; _key text;
  _d public.deliveries; _u public.deliveries; _o public.orders; _s public.stores;
  _acceptance boolean; _next public.delivery_status; _kind public.delivery_event_type;
  _existing jsonb; _blocking boolean; _order_from public.order_status;
  _order_to public.order_status; _clean_note text; _result jsonb; _occ_id uuid;
BEGIN
  SELECT courier_id, store_id INTO _cid, _sid FROM private.require_current_courier();

  _key := nullif(btrim(coalesce(_idempotency_key,'')), '');
  IF _key IS NULL OR length(_key) < 8 OR length(_key) > 120 THEN
    RAISE EXCEPTION 'IDEMPOTENCY_KEY_REQUIRED' USING ERRCODE='P0001';
  END IF;

  SELECT i.result INTO _existing FROM public.courier_action_intents i
   WHERE i.courier_id = _cid AND i.idempotency_key = _key;
  IF _existing IS NOT NULL THEN RETURN _existing; END IF;

  _clean_note := nullif(btrim(coalesce(_note,'')), '');
  IF _clean_note IS NOT NULL THEN
    IF length(_clean_note) > 300 THEN RAISE EXCEPTION 'INVALID_NOTE' USING ERRCODE='P0001'; END IF;
    IF _clean_note ~ '[<>]' THEN RAISE EXCEPTION 'INVALID_NOTE' USING ERRCODE='P0001'; END IF;
  END IF;

  SELECT * INTO _d FROM public.deliveries d
   WHERE d.id = _delivery_id AND d.store_id = _sid FOR UPDATE;
  IF NOT FOUND OR _d.courier_id IS DISTINCT FROM _cid THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE='P0001';
  END IF;
  IF _expected_version IS NULL OR _expected_version <> _d.version THEN
    RAISE EXCEPTION 'VERSION_CONFLICT' USING ERRCODE='P0001';
  END IF;

  SELECT * INTO _s FROM public.stores s WHERE s.id = _sid;
  _acceptance := _s.courier_acceptance_required;
  SELECT * INTO _o FROM public.orders o WHERE o.id = _d.order_id AND o.store_id = _sid FOR UPDATE;
  IF _o.status = 'cancelado' THEN RAISE EXCEPTION 'ORDER_CANCELLED' USING ERRCODE='P0001'; END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.delivery_occurrences x
     WHERE x.store_id = _sid AND x.delivery_id = _d.id
       AND x.requires_store_attention AND x.resolved_at IS NULL) INTO _blocking;

  -- Ocorrência: evento, nunca estado do pedido.
  IF _action = 'report_occurrence' THEN
    IF _d.status NOT IN ('atribuida','aceita','coletada','em_rota') THEN
      RAISE EXCEPTION 'INVALID_TRANSITION' USING ERRCODE='P0001';
    END IF;
    IF _reason_code IS NULL THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE='P0001'; END IF;

    INSERT INTO public.delivery_occurrences
      (store_id, delivery_id, courier_id, code, note, requires_store_attention)
    VALUES (_sid, _d.id, _cid, _reason_code, _clean_note,
            _reason_code <> 'customer_asked_to_wait')
    RETURNING id INTO _occ_id;

    UPDATE public.deliveries d SET version = d.version + 1, updated_at = now()
     WHERE d.id = _d.id AND d.store_id = _sid AND d.version = _expected_version
    RETURNING * INTO _u;
    IF NOT FOUND THEN RAISE EXCEPTION 'VERSION_CONFLICT' USING ERRCODE='P0001'; END IF;

    INSERT INTO public.delivery_events
      (store_id, delivery_id, courier_id, kind, description, actor_user_id, reason_code, delivery_version)
    VALUES (_sid, _d.id, _cid, 'ocorrencia', NULL, _uid, _reason_code, _u.version);

    INSERT INTO public.audit_logs (store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
    VALUES (_sid, _uid, 'entregador', 'delivery.occurrence_reported', 'delivery_occurrences', _occ_id,
            jsonb_build_object('deliveryId', _d.id, 'code', _reason_code));

    PERFORM private.emit_store_event(_sid, 'delivery', _d.id, 'delivery.occurrence_reported', _u.version);

    _result := jsonb_build_object('ok', true, 'deliveryId', _d.id, 'version', _u.version,
                                  'occurrenceId', _occ_id);
    INSERT INTO public.courier_action_intents (store_id, courier_id, delivery_id, action, idempotency_key, result)
    VALUES (_sid, _cid, _d.id, _action, _key, _result);
    RETURN _result;
  END IF;

  -- Recusa: libera a responsabilidade, preserva a entrega.
  IF _action = 'decline' THEN
    IF NOT _acceptance OR _d.status <> 'atribuida' THEN
      RAISE EXCEPTION 'INVALID_TRANSITION' USING ERRCODE='P0001';
    END IF;
    IF _reason_code IS NULL OR _reason_code NOT IN
       ('unavailable','vehicle_problem','cannot_reach_store','personal_issue','other') THEN
      RAISE EXCEPTION 'INVALID_REASON' USING ERRCODE='P0001';
    END IF;

    UPDATE public.deliveries d
       SET courier_id = NULL, status = 'pendente', assigned_at = NULL, accepted_at = NULL,
           arrived_at_store_at = NULL, reason_code = _reason_code,
           version = d.version + 1, updated_at = now()
     WHERE d.id = _d.id AND d.store_id = _sid AND d.version = _expected_version
    RETURNING * INTO _u;
    IF NOT FOUND THEN RAISE EXCEPTION 'VERSION_CONFLICT' USING ERRCODE='P0001'; END IF;

    INSERT INTO public.delivery_events
      (store_id, delivery_id, courier_id, previous_courier_id, kind, description, actor_user_id, reason_code, delivery_version)
    VALUES (_sid, _d.id, NULL, _cid, 'ocorrencia', _clean_note, _uid, _reason_code, _u.version);

    INSERT INTO public.audit_logs (store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
    VALUES (_sid, _uid, 'entregador', 'delivery.declined', 'deliveries', _d.id,
            jsonb_build_object('reasonCode', _reason_code, 'reasonNote', _clean_note, 'version', _u.version));

    PERFORM private.emit_store_event(_sid, 'delivery', _d.id, 'delivery.declined', _u.version);

    _result := jsonb_build_object('ok', true, 'deliveryId', _d.id, 'version', _u.version, 'released', true);
    INSERT INTO public.courier_action_intents (store_id, courier_id, delivery_id, action, idempotency_key, result)
    VALUES (_sid, _cid, _d.id, _action, _key, _result);
    RETURN _result;
  END IF;

  -- Marcos operacionais
  IF _action = 'accept' THEN
    IF NOT _acceptance OR _d.status <> 'atribuida' THEN
      RAISE EXCEPTION 'INVALID_TRANSITION' USING ERRCODE='P0001'; END IF;
    _next := 'aceita'; _kind := 'aceita';
  ELSIF _action = 'confirm_arrival' THEN
    IF _d.status NOT IN ('atribuida','aceita') THEN
      RAISE EXCEPTION 'INVALID_TRANSITION' USING ERRCODE='P0001'; END IF;
    IF _d.status = 'atribuida' AND _acceptance THEN
      RAISE EXCEPTION 'ACCEPTANCE_REQUIRED' USING ERRCODE='P0001'; END IF;
    IF _d.arrived_at_store_at IS NOT NULL THEN
      RAISE EXCEPTION 'INVALID_TRANSITION' USING ERRCODE='P0001'; END IF;
    _next := _d.status; _kind := 'chegada_loja';
  ELSIF _action = 'confirm_pickup' THEN
    IF _d.status NOT IN ('atribuida','aceita') OR _d.arrived_at_store_at IS NULL THEN
      RAISE EXCEPTION 'INVALID_TRANSITION' USING ERRCODE='P0001'; END IF;
    IF _d.status = 'atribuida' AND _acceptance THEN
      RAISE EXCEPTION 'ACCEPTANCE_REQUIRED' USING ERRCODE='P0001'; END IF;
    _next := 'coletada'; _kind := 'coleta';
  ELSIF _action = 'start_delivery' THEN
    IF _d.status <> 'coletada' THEN RAISE EXCEPTION 'INVALID_TRANSITION' USING ERRCODE='P0001'; END IF;
    IF _o.status <> 'aguardando_entregador' THEN
      RAISE EXCEPTION 'ORDER_STATE_NOT_ALLOWED' USING ERRCODE='P0001'; END IF;
    _next := 'em_rota'; _kind := 'inicio_entrega';
    _order_from := _o.status; _order_to := 'saiu_para_entrega';
  ELSIF _action = 'complete_delivery' THEN
    IF _d.status <> 'em_rota' THEN RAISE EXCEPTION 'INVALID_TRANSITION' USING ERRCODE='P0001'; END IF;
    IF _blocking THEN RAISE EXCEPTION 'OCCURRENCE_OPEN' USING ERRCODE='P0001'; END IF;
    IF _o.status <> 'saiu_para_entrega' THEN
      RAISE EXCEPTION 'ORDER_STATE_NOT_ALLOWED' USING ERRCODE='P0001'; END IF;
    _next := 'concluida'; _kind := 'concluida';
    _order_from := _o.status; _order_to := 'entregue';
  ELSE
    RAISE EXCEPTION 'INVALID_ACTION' USING ERRCODE='P0001';
  END IF;

  UPDATE public.deliveries d
     SET status = _next,
         accepted_at = CASE WHEN _action = 'accept' THEN now() ELSE d.accepted_at END,
         arrived_at_store_at = CASE WHEN _action = 'confirm_arrival' THEN now() ELSE d.arrived_at_store_at END,
         picked_up_at = CASE WHEN _action = 'confirm_pickup' THEN now() ELSE d.picked_up_at END,
         started_at = CASE WHEN _action = 'start_delivery' THEN now() ELSE d.started_at END,
         completed_at = CASE WHEN _action = 'complete_delivery' THEN now() ELSE d.completed_at END,
         version = d.version + 1,
         updated_at = now()
   WHERE d.id = _d.id AND d.store_id = _sid AND d.version = _expected_version AND d.courier_id = _cid
  RETURNING * INTO _u;
  IF NOT FOUND THEN RAISE EXCEPTION 'VERSION_CONFLICT' USING ERRCODE='P0001'; END IF;

  INSERT INTO public.delivery_events
    (store_id, delivery_id, courier_id, kind, actor_user_id, delivery_version)
  VALUES (_sid, _d.id, _cid, _kind, _uid, _u.version);

  IF _order_to IS NOT NULL THEN
    UPDATE public.orders o
       SET status = _order_to,
           version = o.version + 1,
           finished_at = CASE WHEN _order_to = 'entregue' THEN now() ELSE o.finished_at END,
           updated_at = now()
     WHERE o.id = _o.id AND o.store_id = _sid AND o.status = _order_from AND o.version = _o.version;
    IF NOT FOUND THEN RAISE EXCEPTION 'VERSION_CONFLICT' USING ERRCODE='P0001'; END IF;

    INSERT INTO public.order_status_history
      (store_id, order_id, from_status, to_status, actor_kind, actor_user_id, actor_courier_id, action)
    VALUES (_sid, _o.id, _order_from, _order_to, 'entregador', _uid, _cid, _action);

    PERFORM private.emit_store_event(_sid, 'order', _o.id, 'order.status_changed', _o.version + 1);
  END IF;

  INSERT INTO public.audit_logs (store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
  VALUES (_sid, _uid, 'entregador', 'delivery.' || _action, 'deliveries', _d.id,
          jsonb_build_object('status', _u.status::text, 'version', _u.version));

  PERFORM private.emit_store_event(_sid, 'delivery', _d.id, 'delivery.' || _action, _u.version);

  _result := jsonb_build_object('ok', true, 'deliveryId', _d.id,
                                'status', _u.status::text, 'version', _u.version);
  INSERT INTO public.courier_action_intents (store_id, courier_id, delivery_id, action, idempotency_key, result)
  VALUES (_sid, _cid, _d.id, _action, _key, _result);
  RETURN _result;
END; $function$
;

drop function public.decline_my_delivery_assignment(uuid, integer, text, text);

create function public.decline_my_delivery_assignment(_delivery_id uuid, _expected_version integer, _reason_code text, _idempotency_key text, _reason_note text default null)
returns jsonb
language sql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $wrapper$
  select private.courier_delivery_action('decline', _delivery_id, _expected_version, _idempotency_key, _reason_code, _reason_note)
$wrapper$;

revoke all on function public.decline_my_delivery_assignment(uuid, integer, text, text, text) from public;
grant execute on function public.decline_my_delivery_assignment(uuid, integer, text, text, text) to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_store_delivery_assignment(_store_id uuid, _order_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare _store uuid; _o public.orders; _d public.deliveries; _c public.couriers; _events jsonb;
begin
  _store:=private.resolve_store(_store_id); perform private.require_permission('couriers.view',_store);
  select * into _o from public.orders o where o.id=_order_id and o.store_id=_store;
  if not found then raise exception 'NOT_FOUND' using errcode='P0001'; end if;
  if _o.fulfillment<>'entrega' then return jsonb_build_object('applicable',false); end if;
  select * into _d from public.deliveries d where d.store_id=_store and d.order_id=_order_id;
  if _d.courier_id is not null then select * into _c from public.couriers c where c.id=_d.courier_id and c.store_id=_store; end if;
  select coalesce(jsonb_agg(jsonb_build_object('occurredAt',e.created_at,'kind',e.kind::text,'reasonCode',e.reason_code,'note',e.description,
    'courierName',(select cc.full_name from public.couriers cc where cc.id=e.courier_id and cc.store_id=_store),
    'previousCourierName',(select pc.full_name from public.couriers pc where pc.id=e.previous_courier_id and pc.store_id=_store),
    'version',e.delivery_version) order by e.created_at desc),'[]'::jsonb) into _events
  from public.delivery_events e where e.store_id=_store and e.delivery_id=_d.id;
  return jsonb_build_object(
    'applicable',true,'orderStatus',_o.status::text,'orderVersion',_o.version,
    'delivery',case when _d.id is null then null else jsonb_build_object(
      'deliveryId',_d.id,'status',_d.status::text,'version',_d.version,'assignedAt',_d.assigned_at,
      'route',private.delivery_route_operational_projection(_d.id),
      'returnStartedAt',_d.return_started_at,'returnedToStoreAt',_d.returned_to_store_at,
      'returnReasonCode',_d.return_reason_code,'returnNote',_d.return_note,
      'courier',case when _c.id is null then null else jsonb_build_object(
        'courierId',_c.id,'displayName',_c.full_name,'vehicle',_c.vehicle,
        'presenceStatus',case when _c.is_online then 'online' else 'offline' end,'isActive',(_c.status='ativo')) end,
      'history',_events
    ) end,
    'canAssign',private.has_permission('couriers.assign',_store),
    'canCancel',private.has_permission('orders.cancel',_store),
    'postReturnPending',coalesce(_d.status='devolvida_loja',false)
  );
end;
$function$
;
