-- LOTE F4 (melhoria Comandiva) — ganhos do entregador por MODELO DE
-- PAGAMENTO da loja (decisao do dono, 10/12/2026): cada loja paga de um
-- jeito — 'por_entrega', 'diaria' ou 'salario' — e a tela de ganhos do
-- entregador reflete o modelo da loja dele.
--
-- Desenho:
--   * A configuracao mora no vinculo loja x entregador (public.couriers:
--     payment_model + payment_amount_cents). Como 1 login = 1 entregador
--     = 1 loja (courier_auth_identities.auth_user_id UNIQUE), "agregar
--     por loja" = a estrutura sai por loja (hoje 1 linha por entregador).
--   * A loja configura na tela do entregador (couriers.update), com
--     versao otimista e auditoria com antes/depois (audit_logs
--     'courier.payment_terms_updated').
--   * Calculo (private.courier_earnings) usa o valor VIGENTE sobre as
--     entregas concluidas do periodo — sem vigencia historica de valores
--     (simplificacao registrada no DECISION_LOG, D-094): trocar o valor
--     recalcula o periodo inteiro pelo valor novo.
--   * Regras por modelo (dia = dia local da loja, stores.timezone):
--       por_entrega: concluidas no periodo x valor;
--       diaria:      dias com >= 1 concluida x valor da diaria;
--       salario:     soma por mes do periodo de
--                    round(valor_mensal x dias_cobertos_no_mes / dias_no_mes)
--                    — mes inteiro coberto = valor cheio; mes parcial =
--                    proporcional aos dias corridos do recorte.
--   * O entregador le os proprios ganhos (get_my_courier_earnings); a
--     loja confere por entregador (get_store_courier_earnings,
--     couriers.view). Ninguem le ganho de outro entregador/loja.

ALTER TABLE public.couriers
  ADD COLUMN IF NOT EXISTS payment_model text NOT NULL DEFAULT 'por_entrega',
  ADD COLUMN IF NOT EXISTS payment_amount_cents integer NOT NULL DEFAULT 0;
DO $$ BEGIN
  ALTER TABLE public.couriers
    ADD CONSTRAINT couriers_payment_model_check
    CHECK (payment_model IN ('por_entrega','diaria','salario'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.couriers
    ADD CONSTRAINT couriers_payment_amount_check
    CHECK (payment_amount_cents >= 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE OR REPLACE FUNCTION private.courier_earnings(_store_id uuid, _courier_id uuid, _from date, _to date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE
  _c public.couriers; _tz text; _days jsonb; _months jsonb;
  _completed integer; _active_days integer; _total integer := 0;
BEGIN
  IF _from IS NULL OR _to IS NULL OR _from > _to OR (_to - _from) > 366 THEN
    RAISE EXCEPTION 'INVALID_PERIOD' USING ERRCODE = 'P0001';
  END IF;
  SELECT * INTO _c FROM public.couriers c WHERE c.id = _courier_id AND c.store_id = _store_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001'; END IF;
  SELECT coalesce(nullif(s.timezone, ''), 'America/Sao_Paulo') INTO _tz
    FROM public.stores s WHERE s.id = _store_id;

  SELECT coalesce(jsonb_agg(x ORDER BY x->>'date'), '[]'::jsonb), coalesce(sum(n), 0)
    INTO _days, _completed
    FROM (
      SELECT jsonb_build_object('date', d::date, 'deliveries', n) AS x, n
        FROM (
          SELECT (dd.completed_at AT TIME ZONE _tz)::date AS d, count(*)::integer AS n
            FROM public.deliveries dd
           WHERE dd.store_id = _store_id AND dd.courier_id = _courier_id
             AND dd.status = 'concluida' AND dd.completed_at IS NOT NULL
             AND (dd.completed_at AT TIME ZONE _tz)::date BETWEEN _from AND _to
           GROUP BY 1
        ) g
    ) s;
  _active_days := jsonb_array_length(_days);

  IF _c.payment_model = 'por_entrega' THEN
    _total := _completed * _c.payment_amount_cents;
  ELSIF _c.payment_model = 'diaria' THEN
    _total := _active_days * _c.payment_amount_cents;
  ELSE -- salario: proporcional por mes dentro do recorte
    SELECT coalesce(jsonb_agg(x ORDER BY x->>'month'), '[]'::jsonb),
           coalesce(sum(v), 0)
      INTO _months, _total
      FROM (
        SELECT jsonb_build_object('month', to_char(m, 'YYYY-MM'),
                 'daysInMonth', dim, 'coveredDays', cov, 'amountCents', v) AS x, v
          FROM (
            SELECT m,
                   (date_trunc('month', m) + interval '1 month - 1 day')::date
                     - date_trunc('month', m)::date + 1 AS dim,
                   least(_to, (date_trunc('month', m) + interval '1 month - 1 day')::date)
                     - greatest(_from, date_trunc('month', m)::date) + 1 AS cov,
                   round(_c.payment_amount_cents::numeric
                     * (least(_to, (date_trunc('month', m) + interval '1 month - 1 day')::date)
                        - greatest(_from, date_trunc('month', m)::date) + 1)
                     / ((date_trunc('month', m) + interval '1 month - 1 day')::date
                        - date_trunc('month', m)::date + 1))::integer AS v
              FROM generate_series(date_trunc('month', _from::timestamp),
                                   date_trunc('month', _to::timestamp),
                                   interval '1 month') m
          ) mm
      ) s;
  END IF;

  RETURN jsonb_build_object(
    'storeId', _store_id, 'courierId', _courier_id,
    'storeName', (SELECT s.name FROM public.stores s WHERE s.id = _store_id),
    'model', _c.payment_model, 'amountCents', _c.payment_amount_cents,
    'period', jsonb_build_object('from', _from, 'to', _to),
    'deliveriesCompleted', _completed, 'activeDays', _active_days,
    'totalCents', _total, 'days', _days,
    'months', coalesce(_months, '[]'::jsonb));
END;
$$;
REVOKE ALL ON FUNCTION private.courier_earnings(uuid, uuid, date, date)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_my_courier_earnings(_from date, _to date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE _cid uuid; _sid uuid;
BEGIN
  SELECT courier_id, store_id INTO _cid, _sid FROM private.require_current_courier();
  RETURN private.courier_earnings(_sid, _cid, _from, _to);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_store_courier_earnings(_store_id uuid, _courier_id uuid, _from date, _to date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE _store uuid;
BEGIN
  _store := private.resolve_store(_store_id);
  PERFORM private.require_permission('couriers.view', _store);
  RETURN private.courier_earnings(_store, _courier_id, _from, _to);
END;
$$;

-- Loja configura o modelo/valor do entregador (auditoria com antes/depois).
CREATE OR REPLACE FUNCTION public.set_store_courier_payment_terms(
  _store_id uuid, _courier_id uuid, _expected_version integer,
  _model text, _amount_cents integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE _store uuid; _c public.couriers; _u public.couriers; _model_clean text;
BEGIN
  _store := private.resolve_store(_store_id);
  PERFORM private.require_permission('couriers.update', _store);
  SELECT * INTO _c FROM public.couriers c WHERE c.id = _courier_id AND c.store_id = _store;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001'; END IF;
  IF _expected_version IS NULL OR _expected_version <> _c.version THEN
    RAISE EXCEPTION 'VERSION_CONFLICT' USING ERRCODE = 'P0001';
  END IF;
  _model_clean := lower(btrim(coalesce(_model, '')));
  IF _model_clean NOT IN ('por_entrega','diaria','salario') THEN
    RAISE EXCEPTION 'INVALID_PAYMENT_MODEL' USING ERRCODE = 'P0001';
  END IF;
  IF _amount_cents IS NULL OR _amount_cents < 0 OR _amount_cents > 100000000 THEN
    RAISE EXCEPTION 'INVALID_PAYMENT_AMOUNT' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.couriers c
     SET payment_model = _model_clean,
         payment_amount_cents = _amount_cents,
         version = c.version + 1,
         updated_at = now()
   WHERE c.id = _courier_id AND c.store_id = _store AND c.version = _expected_version
  RETURNING * INTO _u;
  IF NOT FOUND THEN RAISE EXCEPTION 'VERSION_CONFLICT' USING ERRCODE = 'P0001'; END IF;

  INSERT INTO public.audit_logs (store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
  VALUES (_store, auth.uid(), 'loja', 'courier.payment_terms_updated', 'couriers', _courier_id,
          jsonb_build_object(
            'fields', to_jsonb(ARRAY['payment_model','payment_amount_cents']),
            'before', jsonb_build_object('model', _c.payment_model, 'amountCents', _c.payment_amount_cents),
            'after', jsonb_build_object('model', _u.payment_model, 'amountCents', _u.payment_amount_cents)));

  PERFORM private.emit_store_event(_store, 'courier', _courier_id,
    'courier.payment_terms_updated', _u.version);

  RETURN public.get_my_store_courier_detail(_store, _courier_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_my_courier_earnings(date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_store_courier_earnings(uuid, uuid, date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_store_courier_payment_terms(uuid, uuid, integer, text, integer) TO authenticated;

-- Lista e detalhe da loja expoem o modelo de pagamento (aditivo).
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
      'paymentModel',c.payment_model,'paymentAmountCents',c.payment_amount_cents,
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
    'paymentModel',_c.payment_model,'paymentAmountCents',_c.payment_amount_cents,
    'currentAssignment',case when _d.id is null then null else jsonb_build_object(
      'deliveryId',_d.id,'deliveryStatus',_d.status::text,'orderNumber',(select o.order_number from public.orders o where o.id=_d.order_id and o.store_id=_store),
      'assignedAt',_d.assigned_at,'route',private.delivery_route_operational_projection(_d.id)) end,
    'createdAt',_c.created_at,'updatedAt',_c.updated_at,'version',_c.version,'history',_hist,
    'allowedActions',to_jsonb(private.courier_allowed_actions(_store,_c.status)));
end; $function$;
