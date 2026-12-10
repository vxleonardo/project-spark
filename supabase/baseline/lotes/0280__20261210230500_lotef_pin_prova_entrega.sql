-- LOTE F2 (melhoria Comandiva) — prova de entrega por PIN OPCIONAL, quem
-- decide e a LOJA (decisao do dono, 10/12/2026).
--
-- Desenho (portado do PR #60, branch fix/courier-p0-hardening, ago/2026 —
-- desenho sao, nunca mergeado; a migration de decline-note dele foi
-- superseded pelo Lote B/0270 e NAO entra aqui):
--   * stores.delivery_proof_mode: 'none' (default) | 'pin' — configuracao
--     por loja, troca auditada (store.manage_settings).
--   * deliveries.proof_mode: SNAPSHOT do modo da loja no start_my_delivery
--     (trocar a config no meio da rota nao muda a entrega em curso).
--   * O PIN tem 6 digitos e e DERIVADO do tracking_token_hash do pedido
--     (private.delivery_proof_pin, IMMUTABLE, sem EXECUTE pros papeis do
--     app): nunca persistido em texto puro. O cliente ve o PIN na tela
--     publica de acompanhamento (storefront_delivery_proof, so
--     service_role, so com a entrega 'em_rota'); a loja NAO ve o PIN.
--   * complete_my_delivery(_proof_code) valida no servidor com janela de
--     5 tentativas / 10 min (entrada malformada nao consome tentativa).
-- ACRESCIMO do Lote F sobre o #60 (padrao do produto: escape registrado):
--   * complete_my_delivery_with_proof_escape: quando o PIN falha (cliente
--     sem o codigo, ausente, sem sinal), o entregador conclui registrando
--     o MOTIVO (codigo fechado + nota opcional); fica gravado
--     proof_outcome='escape' + evento + auditoria, e a loja ve no detalhe
--     da entrega se concluiu com PIN ('pin') ou com escape ('escape').

ALTER TABLE public.stores
  ADD COLUMN IF NOT EXISTS delivery_proof_mode text NOT NULL DEFAULT 'none';
DO $$ BEGIN
  ALTER TABLE public.stores
    ADD CONSTRAINT stores_delivery_proof_mode_check
    CHECK (delivery_proof_mode IN ('none','pin'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.deliveries
  ADD COLUMN IF NOT EXISTS proof_mode text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS proof_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS proof_failed_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS proof_attempt_window_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS proof_outcome text,
  ADD COLUMN IF NOT EXISTS proof_escape_reason text,
  ADD COLUMN IF NOT EXISTS proof_escape_at timestamptz;
DO $$ BEGIN
  ALTER TABLE public.deliveries
    ADD CONSTRAINT deliveries_proof_mode_check
    CHECK (proof_mode IN ('none','pin'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.deliveries
    ADD CONSTRAINT deliveries_proof_outcome_check
    CHECK (proof_outcome IS NULL OR proof_outcome IN ('pin','escape'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Derivacao deterministica do PIN (nunca persistido). IMMUTABLE de
-- proposito: funcoes usadas em RLS nao podem depender de segredo mutavel.
CREATE OR REPLACE FUNCTION private.delivery_proof_pin(_tracking_token_hash text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
  SELECT CASE
    WHEN _tracking_token_hash IS NULL OR length(_tracking_token_hash) < 16 THEN NULL
    ELSE lpad((('x' || substr(md5(_tracking_token_hash || ':comandiva-delivery-proof:v1'), 1, 8))::bit(32)::bigint % 1000000)::text, 6, '0')
  END;
$$;
-- O helper e interno: wrappers SECURITY DEFINER do dono chamam; os papeis
-- do app NAO executam direto (ninguem deriva PIN de hash arbitrario).
REVOKE ALL ON FUNCTION private.delivery_proof_pin(text)
  FROM PUBLIC, anon, authenticated, service_role;

-- Snapshot do modo de prova ao sair pra entrega.
CREATE OR REPLACE FUNCTION public.start_my_delivery(_delivery_id uuid, _expected_version integer, _idempotency_key text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE _result jsonb; _sid uuid;
BEGIN
  _result := private.courier_delivery_action(
    'start_delivery', _delivery_id, _expected_version, _idempotency_key);
  SELECT d.store_id INTO _sid
    FROM public.deliveries d
   WHERE d.id = _delivery_id AND d.status = 'em_rota';
  IF _sid IS NOT NULL THEN
    UPDATE public.deliveries d
       SET proof_mode = (
             SELECT s.delivery_proof_mode FROM public.stores s WHERE s.id = _sid
           ),
           proof_verified_at = NULL,
           proof_failed_attempts = 0,
           proof_attempt_window_started_at = NULL,
           proof_outcome = NULL,
           proof_escape_reason = NULL,
           proof_escape_at = NULL
     WHERE d.id = _delivery_id
       AND d.store_id = _sid;
  END IF;
  RETURN _result;
END;
$$;

-- Conclusao com PIN (4 args). Sem prova exigida, delega pra acao canonica.
CREATE OR REPLACE FUNCTION public.complete_my_delivery(
  _delivery_id uuid, _expected_version integer, _idempotency_key text, _proof_code text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE
  _cid uuid; _sid uuid; _d public.deliveries; _o public.orders; _key text; _existing jsonb;
  _clean_code text; _expected_code text; _attempts integer; _window timestamptz;
  _remaining integer; _retry integer;
BEGIN
  SELECT courier_id, store_id INTO _cid, _sid FROM private.require_current_courier();
  _key := nullif(btrim(coalesce(_idempotency_key, '')), '');
  IF _key IS NULL OR length(_key) < 8 OR length(_key) > 120 THEN
    RAISE EXCEPTION 'IDEMPOTENCY_KEY_REQUIRED' USING ERRCODE = 'P0001';
  END IF;
  SELECT i.result INTO _existing FROM public.courier_action_intents i
   WHERE i.courier_id = _cid AND i.idempotency_key = _key;
  IF _existing IS NOT NULL THEN RETURN _existing; END IF;

  SELECT * INTO _d FROM public.deliveries d
   WHERE d.id = _delivery_id AND d.store_id = _sid AND d.courier_id = _cid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001'; END IF;
  IF _expected_version IS NULL OR _expected_version <> _d.version THEN
    RAISE EXCEPTION 'VERSION_CONFLICT' USING ERRCODE = 'P0001';
  END IF;
  IF _d.proof_mode <> 'pin' OR _d.status <> 'em_rota' THEN
    RETURN private.courier_delivery_action(
      'complete_delivery', _delivery_id, _expected_version, _idempotency_key);
  END IF;

  SELECT * INTO _o FROM public.orders o WHERE o.id = _d.order_id AND o.store_id = _sid;
  _clean_code := regexp_replace(coalesce(_proof_code, ''), '\D', '', 'g');
  _expected_code := private.delivery_proof_pin(_o.tracking_token_hash);
  _window := _d.proof_attempt_window_started_at;
  IF _window IS NULL OR _window <= now() - interval '10 minutes' THEN
    _attempts := 0; _window := now();
  ELSE
    _attempts := _d.proof_failed_attempts;
  END IF;

  IF _attempts >= 5 THEN
    _retry := greatest(1, ceil(extract(epoch FROM ((_window + interval '10 minutes') - now())))::integer);
    RETURN jsonb_build_object('ok', false, 'error', 'PROOF_RATE_LIMITED',
      'attemptsRemaining', 0, 'retryAfterSeconds', _retry);
  END IF;

  _remaining := greatest(0, 5 - _attempts);
  IF length(_clean_code) <> 6 THEN
    -- Entrada malformada nao consome tentativa.
    RETURN jsonb_build_object('ok', false, 'error', 'INVALID_PROOF',
      'attemptsRemaining', _remaining, 'retryAfterSeconds', 0);
  END IF;
  IF _expected_code IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'PROOF_UNAVAILABLE',
      'attemptsRemaining', _remaining, 'retryAfterSeconds', 0);
  END IF;

  IF _clean_code <> _expected_code THEN
    _attempts := _attempts + 1;
    _remaining := greatest(0, 5 - _attempts);
    UPDATE public.deliveries
       SET proof_failed_attempts = _attempts,
           proof_attempt_window_started_at = _window
     WHERE id = _d.id AND store_id = _sid;
    RETURN jsonb_build_object('ok', false, 'error', 'INVALID_PROOF',
      'attemptsRemaining', _remaining,
      'retryAfterSeconds', CASE WHEN _remaining = 0 THEN 600 ELSE 0 END);
  END IF;

  UPDATE public.deliveries
     SET proof_verified_at = now(),
         proof_outcome = 'pin',
         proof_failed_attempts = 0,
         proof_attempt_window_started_at = NULL
   WHERE id = _d.id AND store_id = _sid;
  RETURN private.courier_delivery_action(
    'complete_delivery', _delivery_id, _expected_version, _idempotency_key);
END;
$$;

-- Escape registrado: conclui sem o PIN, com motivo obrigatorio.
-- Codigos: cliente_sem_codigo | cliente_ausente | sem_sinal | outro.
CREATE OR REPLACE FUNCTION public.complete_my_delivery_with_proof_escape(
  _delivery_id uuid, _expected_version integer, _idempotency_key text,
  _reason_code text, _note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE
  _cid uuid; _sid uuid; _uid uuid := auth.uid(); _d public.deliveries;
  _key text; _existing jsonb; _reason text; _note text;
BEGIN
  SELECT courier_id, store_id INTO _cid, _sid FROM private.require_current_courier();
  _key := nullif(btrim(coalesce(_idempotency_key, '')), '');
  IF _key IS NULL OR length(_key) < 8 OR length(_key) > 120 THEN
    RAISE EXCEPTION 'IDEMPOTENCY_KEY_REQUIRED' USING ERRCODE = 'P0001';
  END IF;
  SELECT i.result INTO _existing FROM public.courier_action_intents i
   WHERE i.courier_id = _cid AND i.idempotency_key = _key;
  IF _existing IS NOT NULL THEN RETURN _existing; END IF;

  SELECT * INTO _d FROM public.deliveries d
   WHERE d.id = _delivery_id AND d.store_id = _sid AND d.courier_id = _cid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001'; END IF;
  IF _expected_version IS NULL OR _expected_version <> _d.version THEN
    RAISE EXCEPTION 'VERSION_CONFLICT' USING ERRCODE = 'P0001';
  END IF;
  IF _d.proof_mode <> 'pin' THEN
    RAISE EXCEPTION 'PROOF_NOT_REQUIRED' USING ERRCODE = 'P0001';
  END IF;
  IF _d.status <> 'em_rota' THEN
    RAISE EXCEPTION 'DELIVERY_STATE_NOT_ALLOWED' USING ERRCODE = 'P0001';
  END IF;

  _reason := lower(btrim(coalesce(_reason_code, '')));
  IF _reason NOT IN ('cliente_sem_codigo','cliente_ausente','sem_sinal','outro') THEN
    RAISE EXCEPTION 'INVALID_ESCAPE_REASON' USING ERRCODE = 'P0001';
  END IF;
  _note := nullif(btrim(coalesce(_note, '')), '');
  IF _note IS NOT NULL AND length(_note) > 300 THEN
    RAISE EXCEPTION 'INVALID_NOTE' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.deliveries
     SET proof_outcome = 'escape',
         proof_escape_reason = _reason,
         proof_escape_at = now()
   WHERE id = _d.id AND store_id = _sid;

  INSERT INTO public.delivery_events
    (store_id, delivery_id, courier_id, kind, actor_user_id, reason_code, description, delivery_version)
  VALUES (_sid, _d.id, _cid, 'ocorrencia', _uid, 'proof_escape',
          _reason || CASE WHEN _note IS NOT NULL THEN ': ' || _note ELSE '' END,
          _d.version);

  INSERT INTO public.audit_logs (store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
  VALUES (_sid, _uid, 'entregador', 'delivery.proof_escape', 'deliveries', _d.id,
          jsonb_build_object('reasonCode', _reason, 'hasNote', _note IS NOT NULL));

  -- A acao canonica revalida estado/ocorrencias abertas e conclui.
  RETURN private.courier_delivery_action(
    'complete_delivery', _delivery_id, _expected_version, _idempotency_key);
END;
$$;

-- Acompanhamento publico: o PIN so aparece com a entrega 'em_rota' e so
-- via service_role (a Edge de tracking chama; o cliente nunca deriva).
CREATE OR REPLACE FUNCTION public.storefront_delivery_proof(_tracking_token text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'private', 'extensions', 'pg_temp'
AS $$
DECLARE _hash text; _o public.orders; _d public.deliveries;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = 'P0001';
  END IF;
  -- Mesmo hash do trigger orders_hash_tracking_token (sha256 hex do token).
  -- (O PR #60 chamava private.tracking_token_hash, que nunca existiu no
  -- schema real — descoberto na prova do Lote F e corrigido aqui.)
  _hash := CASE WHEN _tracking_token IS NULL OR btrim(_tracking_token) = '' THEN NULL
    ELSE encode(sha256(convert_to(_tracking_token, 'UTF8')), 'hex') END;
  IF _hash IS NULL THEN
    RETURN jsonb_build_object('required', false, 'code', NULL);
  END IF;
  SELECT * INTO _o FROM public.orders o WHERE o.tracking_token_hash = _hash;
  IF NOT FOUND OR _o.fulfillment <> 'entrega' THEN
    RETURN jsonb_build_object('required', false, 'code', NULL);
  END IF;
  SELECT * INTO _d FROM public.deliveries d
   WHERE d.store_id = _o.store_id AND d.order_id = _o.id;
  IF NOT FOUND OR _d.proof_mode <> 'pin' OR _d.status <> 'em_rota' THEN
    RETURN jsonb_build_object('required', false, 'code', NULL);
  END IF;
  RETURN jsonb_build_object('required', true,
    'code', private.delivery_proof_pin(_hash));
END;
$$;
REVOKE ALL ON FUNCTION public.storefront_delivery_proof(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.storefront_delivery_proof(text) TO service_role;

-- Configuracao da loja (leitura p/ qualquer papel com store.view_basic;
-- escrita exige store.manage_settings; troca auditada).
CREATE OR REPLACE FUNCTION public.get_my_store_delivery_proof_settings(_store_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE _store uuid; _mode text;
BEGIN
  _store := private.resolve_store(_store_id);
  PERFORM private.require_permission('store.view_basic', _store);
  SELECT s.delivery_proof_mode INTO _mode FROM public.stores s WHERE s.id = _store;
  RETURN jsonb_build_object('storeId', _store, 'deliveryProofMode', coalesce(_mode, 'none'),
    'canManage', private.has_permission('store.manage_settings', _store));
END;
$$;

CREATE OR REPLACE FUNCTION public.set_my_store_delivery_proof_mode(_store_id uuid, _mode text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE _store uuid; _clean text; _previous text;
BEGIN
  _store := private.resolve_store(_store_id);
  PERFORM private.require_permission('store.manage_settings', _store);
  _clean := lower(btrim(coalesce(_mode, '')));
  IF _clean NOT IN ('none', 'pin') THEN
    RAISE EXCEPTION 'INVALID_DELIVERY_PROOF_MODE' USING ERRCODE = 'P0001';
  END IF;
  SELECT s.delivery_proof_mode INTO _previous FROM public.stores s WHERE s.id = _store;
  IF _previous IS DISTINCT FROM _clean THEN
    UPDATE public.stores s SET delivery_proof_mode = _clean WHERE s.id = _store;
    PERFORM private.log_config_audit(_store, 'store.delivery_proof_mode_updated',
      'stores', _store, ARRAY['delivery_proof_mode']);
  END IF;
  RETURN public.get_my_store_delivery_proof_settings(_store);
END;
$$;

-- O que ESTA entrega exige (o app do entregador consulta na missao).
CREATE OR REPLACE FUNCTION public.get_my_delivery_proof_requirement(_delivery_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE _cid uuid; _sid uuid; _d public.deliveries;
BEGIN
  SELECT courier_id, store_id INTO _cid, _sid FROM private.require_current_courier();
  SELECT * INTO _d FROM public.deliveries d
   WHERE d.id = _delivery_id AND d.store_id = _sid AND d.courier_id = _cid;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001'; END IF;
  RETURN jsonb_build_object('deliveryId', _d.id,
    'proofMode', _d.proof_mode,
    'required', _d.proof_mode = 'pin' AND _d.status = 'em_rota',
    'proofOutcome', _d.proof_outcome,
    'attemptsRemaining', CASE WHEN _d.proof_attempt_window_started_at IS NULL
        OR _d.proof_attempt_window_started_at <= now() - interval '10 minutes'
      THEN 5 ELSE greatest(0, 5 - _d.proof_failed_attempts) END);
END;
$$;

GRANT EXECUTE ON FUNCTION public.complete_my_delivery(uuid, integer, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_my_delivery_with_proof_escape(uuid, integer, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_store_delivery_proof_settings(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_my_store_delivery_proof_mode(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_delivery_proof_requirement(uuid) TO authenticated;

-- Projetor do entregador: a missao expoe o modo de prova e o desfecho.
CREATE OR REPLACE FUNCTION private.courier_delivery_projection(_store uuid, _courier uuid, _delivery_id uuid, _reduced boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  _d public.deliveries; _o public.orders; _s public.stores; _c public.couriers;
  _acceptance boolean; _occ jsonb; _blocking boolean; _actions text[]; _addr jsonb;
begin
  select * into _d from public.deliveries d where d.id=_delivery_id and d.store_id=_store and d.courier_id=_courier;
  if not found then return null; end if;
  select * into _o from public.orders o where o.id=_d.order_id and o.store_id=_store;
  select * into _s from public.stores s where s.id=_store;
  select * into _c from public.couriers c where c.id=_courier and c.store_id=_store;
  _acceptance:=_s.courier_acceptance_required;
  select coalesce(jsonb_agg(jsonb_build_object('occurrenceId',x.id,'code',x.code,'note',x.note,'requiresStoreAttention',x.requires_store_attention,'resolvedAt',x.resolved_at,'createdAt',x.created_at,'version',x.version) order by x.created_at desc),'[]'::jsonb)
  into _occ from public.delivery_occurrences x where x.store_id=_store and x.delivery_id=_d.id;
  select exists(select 1 from public.delivery_occurrences x where x.store_id=_store and x.delivery_id=_d.id and x.requires_store_attention and x.resolved_at is null) into _blocking;
  _actions:=array[]::text[];
  if _d.status='atribuida' and _acceptance then _actions:=array['accept','decline'];
  elsif _d.status in ('atribuida','aceita') then
    if _d.arrived_at_store_at is null then _actions:=array['confirm_arrival']; else _actions:=array['confirm_pickup']; end if;
    _actions:=_actions||array['report_occurrence'];
  elsif _d.status='coletada' then _actions:=array['start_delivery','report_occurrence'];
  elsif _d.status='em_rota' then
    _actions:=array['report_occurrence','start_return_to_store'];
    if not _blocking then _actions:=array['complete_delivery']||_actions; end if;
  elsif _d.status='retornando_loja' then
    _actions:=array['complete_return_to_store','report_occurrence'];
  end if;
  if _reduced then
    return jsonb_build_object('deliveryId',_d.id,'reduced',true,'status',_d.status::text,'version',_d.version,
      'assignedAt',_d.assigned_at,'orderNumber',_o.order_number,'storeName',_s.name,'neighborhood',_o.neighborhood_snapshot,
      'vehicle',_c.vehicle,'route',private.delivery_route_operational_projection(_d.id),'allowedActions',to_jsonb(_actions),
      'returnStartedAt',_d.return_started_at,'returnedToStoreAt',_d.returned_to_store_at,'returnReasonCode',_d.return_reason_code);
  end if;
  _addr:=coalesce(_o.address_snapshot,'{}'::jsonb);
  return jsonb_build_object(
    'deliveryId',_d.id,'reduced',false,'status',_d.status::text,'version',_d.version,'orderId',_o.id,
    'orderNumber',_o.order_number,'orderStatus',_o.status::text,'orderVersion',_o.version,'acceptanceRequired',_acceptance,
    'assignedAt',_d.assigned_at,'acceptedAt',_d.accepted_at,'arrivedAtStoreAt',_d.arrived_at_store_at,
    'pickedUpAt',_d.picked_up_at,'startedAt',_d.started_at,'completedAt',_d.completed_at,
    'returnStartedAt',_d.return_started_at,'returnedToStoreAt',_d.returned_to_store_at,'returnReasonCode',_d.return_reason_code,'returnNote',_d.return_note,
    'proofMode',_d.proof_mode,'proofOutcome',_d.proof_outcome,'proofEscapeReason',_d.proof_escape_reason,
    'vehicle',_c.vehicle,'route',private.delivery_route_operational_projection(_d.id),
    'pickup',jsonb_build_object('storeName',_s.name,'address',_s.address_line,'phone',_s.phone),
    'customer',jsonb_build_object('firstName',split_part(coalesce(_o.customer_name,''),' ',1),'phone',_o.customer_phone,
      'neighborhood',_o.neighborhood_snapshot,'street',_addr->>'street','number',_addr->>'number','complement',_addr->>'complement',
      'reference',_addr->>'reference','notes',_o.customer_notes),
    'payment',jsonb_build_object('method',_o.payment_method_label,'kind',_o.payment_method_kind,'needsChange',coalesce(_o.payment_needs_change,false),
      'changeFor',_o.change_for,'orderAmount',_o.total_amount,'instructions',_o.payment_instructions),
    'occurrences',_occ,'requiresStoreAttention',_blocking,'allowedActions',to_jsonb(_actions)
  );
end;
$function$;

-- Detalhe da entrega na loja: desfecho da prova visivel.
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
      'proof',jsonb_build_object('mode',_d.proof_mode,'outcome',_d.proof_outcome,
        'escapeReason',_d.proof_escape_reason,'verifiedAt',_d.proof_verified_at,'escapeAt',_d.proof_escape_at),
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
$function$;
