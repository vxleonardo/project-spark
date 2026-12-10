-- LOTE F1 (melhoria Comandiva) — entregador pode acumular VARIAS entregas
-- simultaneas (decisao do dono, 10/12/2026). Ate aqui o produto forcava UMA
-- entrega ativa por entregador em tres camadas:
--   (a) indice unico parcial deliveries_one_active_per_courier (lote 0033);
--   (b) guarda COURIER_HAS_ACTIVE_DELIVERY em private.set_delivery_courier
--       (lote 0034) + traducao de unique_violation para a mesma excecao;
--   (c) list_eligible_couriers_for_delivery marcando 'blocked'/'entrega_ativa'
--       quem ja tinha entrega ativa (lote 0138);
-- e o contexto operacional do entregador (lote 0171) projetava UMA entrega
-- (limit 1, pendingAssignment XOR activeDelivery).
--
-- Este lote remove as tres travas e expoe LISTAS no contexto:
--   pendingAssignments[] (projetadas reduzidas) e activeDeliveries[]
--   (projetadas completas), mantendo os campos singulares como espelho do
--   primeiro item (compatibilidade com clientes antigos).
-- Travas legitimas PRESERVADAS: entregador inativo/sem aceite continua
-- bloqueado na atribuicao; desativar entregador com entrega ativa continua
-- proibido (guarda em deactivate_store_courier, lote 0034, nao tocada);
-- oferta expirada/recusa seguem as regras do Lote B.

-- (a) cai o indice unico de 1 ativa por entregador.
DROP INDEX IF EXISTS public.deliveries_one_active_per_courier;

-- (b) set_delivery_courier sem a guarda de entrega ativa e sem a traducao
-- de unique_violation (nao ha mais indice unico violavel neste caminho).
CREATE OR REPLACE FUNCTION private.set_delivery_courier(_store_id uuid, _order_id uuid, _courier_id uuid, _expected_delivery_version integer, _reason_code text, _internal_note text, _is_reassignment boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _store uuid; _o public.orders; _d public.deliveries; _u public.deliveries;
  _c public.couriers; _previous uuid; _note text;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = 'P0001'; END IF;
  _store := private.resolve_store(_store_id);
  PERFORM private.require_permission('couriers.assign', _store);

  SELECT * INTO _o FROM public.orders o WHERE o.id = _order_id AND o.store_id = _store;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001'; END IF;
  IF _o.fulfillment <> 'entrega' THEN RAISE EXCEPTION 'NOT_A_DELIVERY_ORDER' USING ERRCODE = 'P0001'; END IF;
  IF _o.status NOT IN ('pronto','aguardando_entregador') THEN
    RAISE EXCEPTION 'ORDER_STATE_NOT_ALLOWED' USING ERRCODE = 'P0001';
  END IF;

  PERFORM private.ensure_delivery_for_order(_store, _order_id);

  SELECT * INTO _d FROM public.deliveries d
   WHERE d.store_id = _store AND d.order_id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001'; END IF;

  IF _expected_delivery_version IS NULL OR _expected_delivery_version <> _d.version THEN
    RAISE EXCEPTION 'VERSION_CONFLICT' USING ERRCODE = 'P0001';
  END IF;
  IF _d.status NOT IN ('pendente','atribuida','aceita') THEN
    RAISE EXCEPTION 'DELIVERY_STATE_NOT_ALLOWED' USING ERRCODE = 'P0001';
  END IF;

  IF _is_reassignment THEN
    IF _d.courier_id IS NULL THEN RAISE EXCEPTION 'NO_CURRENT_COURIER' USING ERRCODE = 'P0001'; END IF;
    IF _d.courier_id = _courier_id THEN RAISE EXCEPTION 'SAME_COURIER' USING ERRCODE = 'P0001'; END IF;
    IF _reason_code IS NULL OR NOT private.is_valid_reassignment_reason(_reason_code) THEN
      RAISE EXCEPTION 'INVALID_REASON' USING ERRCODE = 'P0001';
    END IF;
  ELSE
    IF _d.courier_id IS NOT NULL THEN RAISE EXCEPTION 'ALREADY_ASSIGNED' USING ERRCODE = 'P0001'; END IF;
  END IF;

  SELECT * INTO _c FROM public.couriers c WHERE c.id = _courier_id AND c.store_id = _store;
  IF NOT FOUND THEN RAISE EXCEPTION 'COURIER_NOT_FOUND' USING ERRCODE = 'P0001'; END IF;
  IF _c.status <> 'ativo' THEN RAISE EXCEPTION 'COURIER_INACTIVE' USING ERRCODE = 'P0001'; END IF;
  IF NOT _c.can_accept_deliveries THEN RAISE EXCEPTION 'COURIER_CANNOT_ACCEPT' USING ERRCODE = 'P0001'; END IF;
  -- LOTE F1: sem guarda de entrega ativa — o entregador pode acumular
  -- varias entregas simultaneas (decisao do dono).

  _note := nullif(btrim(coalesce(_internal_note, '')), '');
  IF _note IS NOT NULL AND length(_note) > 300 THEN
    RAISE EXCEPTION 'INVALID_INTERNAL_NOTE' USING ERRCODE = 'P0001';
  END IF;

  _previous := _d.courier_id;

  UPDATE public.deliveries d
     SET courier_id = _courier_id,
         status = 'atribuida',
         assigned_at = now(),
         accepted_at = NULL,
         assigned_by_user_id = _uid,
         reason_code = CASE WHEN _is_reassignment THEN _reason_code ELSE d.reason_code END,
         notes = coalesce(_note, d.notes),
         version = d.version + 1,
         updated_at = now()
   WHERE d.id = _d.id AND d.store_id = _store AND d.version = _expected_delivery_version
     AND d.courier_id IS NOT DISTINCT FROM _previous
  RETURNING * INTO _u;
  IF NOT FOUND THEN RAISE EXCEPTION 'VERSION_CONFLICT' USING ERRCODE = 'P0001'; END IF;

  INSERT INTO public.delivery_events
    (store_id, delivery_id, courier_id, kind, previous_courier_id, actor_user_id, reason_code, delivery_version)
  VALUES (_store, _u.id, _courier_id, 'atribuida', _previous, _uid,
          CASE WHEN _is_reassignment THEN _reason_code ELSE NULL END, _u.version);

  INSERT INTO public.audit_logs (store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
  VALUES (_store, _uid, 'loja',
          CASE WHEN _is_reassignment THEN 'delivery.courier_reassigned' ELSE 'delivery.courier_assigned' END,
          'deliveries', _u.id,
          jsonb_build_object('orderId', _order_id, 'courierId', _courier_id,
                             'previousCourierId', _previous,
                             'reasonCode', CASE WHEN _is_reassignment THEN _reason_code ELSE NULL END,
                             'version', _u.version));

  PERFORM private.emit_store_event(_store, 'delivery', _u.id,
    CASE WHEN _is_reassignment THEN 'delivery.courier_reassigned' ELSE 'delivery.courier_assigned' END,
    _u.version);

  RETURN public.get_store_delivery_assignment(_store, _order_id);
END;
$function$;

-- (c) elegibilidade: entrega ativa vira INFORMACAO (contagem), nao bloqueio.
CREATE OR REPLACE FUNCTION public.list_eligible_couriers_for_delivery(_store_id uuid, _order_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare _store uuid; _o public.orders; _rows jsonb;
begin
  _store:=private.resolve_store(_store_id); perform private.require_permission('couriers.assign',_store);
  select * into _o from public.orders o where o.id=_order_id and o.store_id=_store;
  if not found then raise exception 'NOT_FOUND' using errcode='P0001'; end if;
  if _o.fulfillment<>'entrega' then raise exception 'NOT_A_DELIVERY_ORDER' using errcode='P0001'; end if;
  select coalesce(jsonb_agg(x order by x->>'displayName'),'[]'::jsonb) into _rows from (
    select jsonb_build_object('courierId',c.id,'displayName',c.full_name,'vehicle',c.vehicle,
      'presenceStatus',case when c.is_online then 'online' else 'offline' end,'lastSeenAt',c.last_seen_at,
      'canAcceptDeliveries',c.can_accept_deliveries,
      'hasActiveDelivery',(cnt.n>0),
      'activeDeliveriesCount',cnt.n,
      'eligibility',case when c.status<>'ativo' then 'blocked' when c.vehicle='nao_informado' then 'blocked'
        when not c.can_accept_deliveries then 'blocked'
        when not c.is_online then 'confirm' else 'eligible' end,
      'blockingReason',case when c.status<>'ativo' then 'conta_inativa' when c.vehicle='nao_informado' then 'veiculo_nao_informado'
        when not c.can_accept_deliveries then 'sem_permissao_de_aceite'
        when not c.is_online then 'offline' else null end,'version',c.version) as x
    from public.couriers c
    cross join lateral (
      select count(*)::integer as n from public.deliveries d
      where d.courier_id=c.id and d.store_id=_store
        and d.status in ('atribuida','aceita','coletada','em_rota','retornando_loja')
    ) cnt
    where c.store_id=_store
  ) s;
  return jsonb_build_object('storeId',_store,'orderId',_order_id,'couriers',_rows);
end; $function$;

-- Contexto operacional: listas N + espelhos singulares (compat).
CREATE OR REPLACE FUNCTION public.get_my_courier_operational_context()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare _cid uuid; _sid uuid; _c public.couriers; _s public.stores; _acceptance boolean;
  _pendings jsonb; _actives jsonb;
begin
  select courier_id,store_id into _cid,_sid from private.require_current_courier();
  select * into _c from public.couriers c where c.id=_cid and c.store_id=_sid;
  select * into _s from public.stores s where s.id=_sid;
  _acceptance:=_s.courier_acceptance_required;
  -- Ofertas aguardando aceite (so existem quando a loja exige aceite):
  select coalesce(jsonb_agg(private.courier_delivery_projection(_sid,_cid,d.id,true) order by d.assigned_at desc),'[]'::jsonb)
    into _pendings
    from public.deliveries d
   where d.store_id=_sid and d.courier_id=_cid and d.status='atribuida' and _acceptance;
  -- Entregas em curso (inclui 'atribuida' quando a loja NAO exige aceite):
  select coalesce(jsonb_agg(private.courier_delivery_projection(_sid,_cid,d.id,false) order by d.assigned_at desc),'[]'::jsonb)
    into _actives
    from public.deliveries d
   where d.store_id=_sid and d.courier_id=_cid
     and (d.status in ('aceita','coletada','em_rota','retornando_loja')
          or (d.status='atribuida' and not _acceptance));
  return jsonb_build_object('courierId',_c.id,'displayName',_c.full_name,'vehicle',_c.vehicle,'storeName',_s.name,
    'storePublicAddress',_s.address_line,'storePhone',_s.phone,'accountStatus',_c.status::text,
    'canAcceptDeliveries',_c.can_accept_deliveries,'acceptanceRequired',_acceptance,'onlineIntent',_c.is_online,
    'presenceStatus',private.courier_presence_status(_c.is_online,_c.last_seen_at),'lastSeenAt',_c.last_seen_at,
    'pendingAssignments',_pendings,'activeDeliveries',_actives,
    'pendingAssignment',case when jsonb_array_length(_pendings)>0 then _pendings->0 else null end,
    'activeDelivery',case when jsonb_array_length(_actives)>0 then _actives->0 else null end,
    'serverNow',now(),'version',_c.version);
end;
$function$;

-- Lista de entregadores da loja: com N ativas o LEFT JOIN antigo multiplicava
-- a linha do entregador (uma por entrega). Vira subconsulta lateral (entrega
-- mais recente) + contagem de ativas; filtro 'ocupado' por EXISTS.
CREATE OR REPLACE FUNCTION public.list_my_store_couriers(_store_id uuid, _account text DEFAULT NULL::text, _presence text DEFAULT NULL::text, _availability text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare _store uuid; _rows jsonb;
begin
  _store:=private.resolve_store(_store_id); perform private.require_permission('couriers.view',_store);
  select coalesce(jsonb_agg(x order by x->>'displayName'),'[]'::jsonb) into _rows from (
    select jsonb_build_object('courierId',c.id,'displayName',c.full_name,'phoneMasked',private.mask_phone(c.phone),
      'vehicle',c.vehicle,'isActive',(c.status='ativo'),'canAcceptDeliveries',c.can_accept_deliveries,
      'presenceStatus',case when c.is_online then 'online' else 'offline' end,'lastSeenAt',c.last_seen_at,
      'activeDeliveriesCount',cnt.n,
      'currentAssignment',case when d.id is null then null else jsonb_build_object('deliveryId',d.id,'orderNumber',o.order_number,'deliveryStatus',d.status::text,'assignedAt',d.assigned_at) end,
      'createdAt',c.created_at,'updatedAt',c.updated_at,'version',c.version,'allowedActions',to_jsonb(private.courier_allowed_actions(_store,c.status))) as x
    from public.couriers c
    cross join lateral (
      select count(*)::integer as n from public.deliveries dd
      where dd.store_id=c.store_id and dd.courier_id=c.id
        and dd.status in ('atribuida','aceita','coletada','em_rota')
    ) cnt
    left join lateral (
      select dd.id, dd.order_id, dd.status, dd.assigned_at from public.deliveries dd
      where dd.store_id=c.store_id and dd.courier_id=c.id
        and dd.status in ('atribuida','aceita','coletada','em_rota')
      order by dd.assigned_at desc limit 1
    ) d on true
    left join public.orders o on o.id=d.order_id and o.store_id=c.store_id
    where c.store_id=_store and (_account is null or c.status::text=_account)
      and (_presence is null or (_presence='online')=c.is_online)
      and (_availability is null or (_availability='ocupado')=(cnt.n>0))
  ) s;
  return jsonb_build_object('storeId',_store,'serverNow',now(),'couriers',_rows);
end; $function$;

-- Detalhe do entregador (loja): contagem de ativas + currentAssignment
-- deterministico (mais recente).
CREATE OR REPLACE FUNCTION public.get_my_store_courier_detail(_store_id uuid, _courier_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare _store uuid; _c public.couriers; _identity public.courier_auth_identities; _d public.deliveries; _hist jsonb; _active_count integer;
begin
  _store:=private.resolve_store(_store_id); perform private.require_permission('couriers.view',_store);
  select * into _c from public.couriers c where c.id=_courier_id and c.store_id=_store;
  if not found then raise exception 'NOT_FOUND' using errcode='P0001'; end if;
  select * into _identity from public.courier_auth_identities i where i.courier_id=_c.id and i.store_id=_store;
  select * into _d from public.deliveries d where d.store_id=_store and d.courier_id=_c.id and d.status in ('atribuida','aceita','coletada','em_rota') order by d.assigned_at desc limit 1;
  select count(*)::integer into _active_count from public.deliveries d where d.store_id=_store and d.courier_id=_c.id and d.status in ('atribuida','aceita','coletada','em_rota','retornando_loja');
  select coalesce(jsonb_agg(jsonb_build_object('occurredAt',a.created_at,'action',a.action,'fields',a.context->'fields','reasonCode',a.context->>'reasonCode') order by a.created_at desc),'[]'::jsonb)
  into _hist from public.audit_logs a where a.store_id=_store and a.entity='couriers' and a.entity_id=_c.id limit 50;
  return jsonb_build_object('courierId',_c.id,'displayName',_c.full_name,'phone',_c.phone,'vehicle',_c.vehicle,
    'loginIdentifier',_identity.login_identifier,'loginEnabled',coalesce(_identity.is_login_enabled,false),
    'requiresPasswordChange',coalesce(_identity.requires_password_change,false),'isActive',(_c.status='ativo'),
    'canAcceptDeliveries',_c.can_accept_deliveries,'presenceStatus',case when _c.is_online then 'online' else 'offline' end,
    'lastSeenAt',_c.last_seen_at,'activeDeliveriesCount',_active_count,
    'currentAssignment',case when _d.id is null then null else jsonb_build_object(
      'deliveryId',_d.id,'deliveryStatus',_d.status::text,'orderNumber',(select o.order_number from public.orders o where o.id=_d.order_id and o.store_id=_store),
      'assignedAt',_d.assigned_at,'route',private.delivery_route_operational_projection(_d.id)) end,
    'createdAt',_c.created_at,'updatedAt',_c.updated_at,'version',_c.version,'history',_hist,
    'allowedActions',to_jsonb(private.courier_allowed_actions(_store,_c.status)));
end; $function$;
