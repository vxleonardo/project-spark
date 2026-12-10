-- LOTE H (melhoria Comandiva) — integracao iFood, SINCRONIZACAO DE VOLTA,
-- VINCULO E SUPERFICIES (continuacao do lote 0283).
--
--  1. public.external_order_status_sync — caixa de SAIDA de status:
--     trigger em orders (source='ifood') traduz a transicao interna
--     para a acao da Merchant API (confirm / start_preparation /
--     ready_to_pickup / dispatch / request_cancellation) e enfileira
--     UMA vez por (canal, pedido externo, acao). Quem drena e a Edge
--     comandiva-ifood-worker, com claim/finish e backoff — a loja
--     nunca espera a chamada ao iFood para operar.
--     Eco: mudancas aplicadas a partir de eventos do canal (lote 0283)
--     marcam a transacao com comandiva.external_origin='on' e o
--     gatilho ignora — o iFood nao recebe de volta o que ele mesmo fez.
--  2. Vinculo pela loja (Configuracoes -> Integracoes): a loja informa
--     o ID do merchant e o vinculo nasce 'aguardando_autorizacao'; o
--     trabalhador, ao conseguir operar com as credenciais (modelo
--     centralizado) ou ao trocar o codigo de autorizacao (distribuido),
--     promove para 'ativo' (ifood_update_link_tokens, lote 0283).
--     Desvincular apaga os tokens e para a ingestao (a ingestao exige
--     vinculo 'ativo').
--  3. Projecoes de pedidos da loja ganham o selo do canal: 'channel'
--     (= orders.source) e 'externalDisplayId' na lista; bloco
--     'external' no detalhe. Corpos copiados do lote 0213 + delta.
--  4. Admin da plataforma: admin_list_store_integrations (somente
--     leitura, guarda platform.stores.view) — estado por loja, ultimo
--     evento/poll e pendencias da caixa de saida.

-- ---------------------------------------------------------------------
-- 1. Caixa de saida de status
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.external_order_status_sync (
  id                 uuid NOT NULL DEFAULT gen_random_uuid(),
  store_id           uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  channel            text NOT NULL,
  external_order_id  text NOT NULL,
  order_id           uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  action             text NOT NULL,
  payload            jsonb NOT NULL DEFAULT '{}'::jsonb,
  status             text NOT NULL DEFAULT 'pendente',
  attempts           int NOT NULL DEFAULT 0,
  next_attempt_at    timestamptz NOT NULL DEFAULT now(),
  last_error         text,
  created_at         timestamptz NOT NULL DEFAULT now(),
  sent_at            timestamptz,
  CONSTRAINT external_order_status_sync_pkey PRIMARY KEY (id),
  CONSTRAINT external_order_status_sync_once_unique UNIQUE (channel, external_order_id, action),
  CONSTRAINT external_order_status_sync_action_check CHECK (
    action IN ('confirm','start_preparation','ready_to_pickup','dispatch','request_cancellation')
  ),
  CONSTRAINT external_order_status_sync_status_check CHECK (
    status IN ('pendente','enviado','falhou','cancelado')
  )
);
CREATE INDEX IF NOT EXISTS external_order_status_sync_due_idx
  ON public.external_order_status_sync (status, next_attempt_at)
  WHERE status IN ('pendente','falhou');
ALTER TABLE public.external_order_status_sync ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.external_order_status_sync FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.external_order_status_sync TO service_role;

CREATE OR REPLACE FUNCTION private.enqueue_external_status_sync()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE
  _ext public.external_orders;
  _action text := NULL;
  _payload jsonb := '{}'::jsonb;
BEGIN
  IF NEW.source <> 'ifood' THEN RETURN NEW; END IF;
  IF coalesce(current_setting('comandiva.external_origin', true), '') = 'on' THEN
    RETURN NEW;  -- veio do canal: nao ecoa de volta
  END IF;

  SELECT * INTO _ext FROM public.external_orders eo WHERE eo.order_id = NEW.id;
  IF NOT FOUND THEN RETURN NEW; END IF;

  _action := CASE
    WHEN NEW.status = 'aceito' AND OLD.status = 'aguardando_confirmacao' THEN 'confirm'
    WHEN NEW.status = 'em_preparo' AND OLD.status = 'aceito' THEN 'start_preparation'
    WHEN NEW.status = 'aguardando_retirada' THEN 'ready_to_pickup'
    WHEN NEW.status = 'aguardando_entregador' AND _ext.delivery_by = 'IFOOD' THEN 'ready_to_pickup'
    WHEN NEW.status = 'saiu_para_entrega' THEN 'dispatch'
    WHEN NEW.status IN ('cancelado','recusado') THEN 'request_cancellation'
    ELSE NULL
  END;

  IF _action = 'request_cancellation' THEN
    _payload := jsonb_build_object(
      'reason', CASE
        WHEN coalesce(NEW.reason_code, '') ILIKE '%indispon%' OR coalesce(NEW.reason_code, '') ILIKE '%item%' THEN '503'
        WHEN coalesce(NEW.reason_code, '') ILIKE '%duplic%' THEN '502'
        ELSE '501' END,
      'internalReasonCode', NEW.reason_code
    );
  END IF;

  IF _action IS NOT NULL THEN
    INSERT INTO public.external_order_status_sync
      (store_id, channel, external_order_id, order_id, action, payload)
    VALUES (NEW.store_id, _ext.channel, _ext.external_order_id, NEW.id, _action, _payload)
    ON CONFLICT (channel, external_order_id, action) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.enqueue_external_status_sync() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_external_status_sync ON public.orders;
CREATE TRIGGER trg_external_status_sync
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION private.enqueue_external_status_sync();

-- Claim/finish da caixa de saida (Edge worker, somente service_role).
CREATE OR REPLACE FUNCTION public.ifood_claim_status_sync(_limit int DEFAULT 20)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
BEGIN
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', s.id, 'storeId', s.store_id, 'externalOrderId', s.external_order_id,
      'orderId', s.order_id, 'action', s.action, 'payload', s.payload,
      'attempts', s.attempts,
      'merchantId', (SELECT l.external_merchant_id FROM public.external_orders eo
                       JOIN public.store_channel_links l
                         ON l.store_id = eo.store_id AND l.channel = eo.channel
                      WHERE eo.order_id = s.order_id)
    ) ORDER BY s.created_at)
    FROM (
      SELECT * FROM public.external_order_status_sync
       WHERE channel = 'ifood' AND status IN ('pendente','falhou')
         AND next_attempt_at <= now() AND attempts < 8
       ORDER BY created_at ASC
       LIMIT greatest(1, least(coalesce(_limit, 20), 100))
       FOR UPDATE SKIP LOCKED
    ) s
  ), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.ifood_finish_status_sync(_id uuid, _ok boolean, _error text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE _s public.external_order_status_sync;
BEGIN
  SELECT * INTO _s FROM public.external_order_status_sync s WHERE s.id = _id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'error', 'not_found'); END IF;
  IF _ok THEN
    UPDATE public.external_order_status_sync
       SET status = 'enviado', sent_at = now(), attempts = attempts + 1,
           last_error = NULL
     WHERE id = _id;
  ELSE
    UPDATE public.external_order_status_sync
       SET status = 'falhou', attempts = attempts + 1,
           last_error = left(coalesce(_error, 'unknown'), 500),
           next_attempt_at = now() + make_interval(mins => least(60, (attempts + 1) * (attempts + 1)))
     WHERE id = _id;
  END IF;
  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.ifood_claim_status_sync(int) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ifood_finish_status_sync(uuid, boolean, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ifood_claim_status_sync(int) TO service_role;
GRANT EXECUTE ON FUNCTION public.ifood_finish_status_sync(uuid, boolean, text) TO service_role;

-- ---------------------------------------------------------------------
-- 2. Vinculo pela loja
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_store_ifood_integration(_store_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE _store uuid; _l public.store_channel_links;
BEGIN
  _store := private.resolve_store(_store_id);
  PERFORM private.require_permission('store.view_basic', _store);
  SELECT * INTO _l FROM public.store_channel_links l
   WHERE l.store_id = _store AND l.channel = 'ifood';
  IF NOT FOUND THEN
    RETURN jsonb_build_object('storeId', _store, 'channel', 'ifood',
      'status', 'nao_vinculado', 'merchantId', NULL, 'merchantName', NULL,
      'lastEventAt', NULL, 'lastPollAt', NULL, 'lastError', NULL,
      'canManage', private.has_permission('store.manage_settings', _store));
  END IF;
  RETURN jsonb_build_object('storeId', _store, 'channel', 'ifood',
    'status', _l.status, 'merchantId', _l.external_merchant_id,
    'merchantName', _l.external_merchant_name,
    'lastEventAt', _l.last_event_at, 'lastPollAt', _l.last_poll_at,
    'lastError', _l.last_error,
    'canManage', private.has_permission('store.manage_settings', _store));
END;
$$;

CREATE OR REPLACE FUNCTION public.request_store_ifood_link(_store_id uuid, _merchant_id text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE _store uuid; _merchant text; _taken uuid;
BEGIN
  _store := private.resolve_store(_store_id);
  PERFORM private.require_permission('store.manage_settings', _store);
  _merchant := nullif(btrim(coalesce(_merchant_id, '')), '');
  IF _merchant IS NULL OR length(_merchant) > 80 THEN
    RAISE EXCEPTION 'INVALID_MERCHANT_ID' USING ERRCODE = 'P0001';
  END IF;
  SELECT l.store_id INTO _taken FROM public.store_channel_links l
   WHERE l.channel = 'ifood' AND l.external_merchant_id = _merchant
     AND l.status <> 'desvinculado' AND l.store_id <> _store;
  IF _taken IS NOT NULL THEN
    RAISE EXCEPTION 'MERCHANT_ALREADY_LINKED' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.store_channel_links (store_id, channel, external_merchant_id, status)
  VALUES (_store, 'ifood', _merchant, 'aguardando_autorizacao')
  ON CONFLICT (store_id, channel) DO UPDATE
    SET external_merchant_id = EXCLUDED.external_merchant_id,
        status = 'aguardando_autorizacao', last_error = NULL, updated_at = now();
  PERFORM private.log_config_audit(_store, 'store.ifood_link_requested',
    'store_channel_links', _store, ARRAY['external_merchant_id']);
  RETURN public.get_my_store_ifood_integration(_store);
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_store_ifood_link(_store_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE _store uuid; _link_id uuid;
BEGIN
  _store := private.resolve_store(_store_id);
  PERFORM private.require_permission('store.manage_settings', _store);
  SELECT l.id INTO _link_id FROM public.store_channel_links l
   WHERE l.store_id = _store AND l.channel = 'ifood';
  IF _link_id IS NOT NULL THEN
    DELETE FROM private.channel_link_secrets s WHERE s.link_id = _link_id;
    UPDATE public.store_channel_links l
       SET status = 'desvinculado', updated_at = now()
     WHERE l.id = _link_id;
    PERFORM private.log_config_audit(_store, 'store.ifood_link_cancelled',
      'store_channel_links', _store, ARRAY['status']);
  END IF;
  RETURN public.get_my_store_ifood_integration(_store);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_my_store_ifood_integration(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_store_ifood_link(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_store_ifood_link(uuid) TO authenticated;

-- ---------------------------------------------------------------------
-- 4. Admin da plataforma: integracoes por loja (somente leitura)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_list_store_integrations()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
BEGIN
  IF NOT private.has_permission('platform.stores.view'::public.app_permission, NULL) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = 'P0001';
  END IF;
  RETURN jsonb_build_object('links', coalesce((
    SELECT jsonb_agg(x ORDER BY x->>'storeName')
    FROM (
      SELECT jsonb_build_object(
        'storeId', s.id, 'storeName', s.name, 'channel', l.channel,
        'status', l.status, 'merchantId', l.external_merchant_id,
        'merchantName', l.external_merchant_name,
        'lastEventAt', l.last_event_at, 'lastPollAt', l.last_poll_at,
        'lastError', l.last_error,
        'orders30d', (SELECT count(*) FROM public.external_orders eo
                       WHERE eo.store_id = s.id AND eo.created_at > now() - interval '30 days'),
        'pendingSync', (SELECT count(*) FROM public.external_order_status_sync sy
                         WHERE sy.store_id = s.id AND sy.status = 'pendente'),
        'failedSync', (SELECT count(*) FROM public.external_order_status_sync sy
                        WHERE sy.store_id = s.id AND sy.status = 'falhou')
      ) AS x
      FROM public.store_channel_links l
      JOIN public.stores s ON s.id = l.store_id
    ) q
  ), '[]'::jsonb));
END;
$$;
REVOKE ALL ON FUNCTION public.admin_list_store_integrations() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_store_integrations() TO authenticated;

-- ---------------------------------------------------------------------
-- 3. Projecoes de pedidos com o selo do canal
-- (corpos identicos aos do lote 0213 + colunas channel/externalDisplayId
--  na lista e bloco external no detalhe)
-- ---------------------------------------------------------------------
create or replace function public.list_my_store_orders(
  _store_id uuid default null::uuid,
  _statuses text[] default null::text[],
  _fulfillment text default null::text,
  _search text default null::text,
  _delayed_only boolean default false,
  _from timestamptz default null::timestamptz,
  _to timestamptz default null::timestamptz,
  _limit integer default 30,
  _cursor timestamptz default null::timestamptz,
  _cursor_id uuid default null::uuid
) returns jsonb
language plpgsql
stable security definer
set search_path to 'public','private','pg_temp'
as $$
declare
  _store uuid;
  _lim integer:=least(greatest(coalesce(_limit,30),1),50);
  _q text:=nullif(btrim(coalesce(_search,'')),'');
  _num integer:=null;
  _rows jsonb;
begin
  _store:=private.resolve_store(_store_id);
  if not private.has_permission('orders.view_queue',_store) then
    raise exception 'FORBIDDEN' using errcode='P0001';
  end if;
  if _q is not null and _q~'^[0-9]+$' and length(_q)<=9 then _num:=_q::integer; end if;

  select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t.ord),'[]'::jsonb) into _rows
  from (
    select o.created_at as ord,o.id as "id",o.order_number as "orderNumber",o.created_at as "createdAt",
      greatest(o.updated_at,coalesce(d.updated_at,o.updated_at)) as "updatedAt",o.status::text as "status",
      private.public_order_status_code(o.status) as "publicCode",o.fulfillment::text as "fulfillment",
      o.source as "channel",
      (select eo.external_display_id from public.external_orders eo where eo.order_id=o.id) as "externalDisplayId",
      split_part(btrim(o.customer_name),' ',1) as "customerFirstName",
      (select count(*) from public.order_items i where i.order_id=o.id and i.store_id=o.store_id) as "itemCount",
      o.total_amount as "total",o.payment_method_label as "paymentLabel",o.eta_minutes as "etaMinutes",o.version as "version",
      private.delivery_route_operational_projection(d.id) as "route",
      (o.status not in ('entregue','retirado','recusado','cancelado') and o.eta_minutes is not null and now()>o.created_at+make_interval(mins=>o.eta_minutes+10)) as "isDelayed",
      greatest(0,(extract(epoch from (now()-o.created_at))/60)::int-coalesce(o.eta_minutes,0)-10) as "delayMinutes",
      to_jsonb(private.order_allowed_actions(o.status,o.fulfillment,o.store_id)) as "allowedActions"
    from public.orders o
    left join public.deliveries d on d.store_id=o.store_id and d.order_id=o.id
    where o.store_id=_store
      and private.order_payment_operational_ready(o.payment_method_kind,o.payment_status)
      and (_statuses is null or o.status::text=any(_statuses))
      and (_fulfillment is null or o.fulfillment::text=_fulfillment)
      and (_from is null or o.created_at>=_from)
      and (_to is null or o.created_at<=_to)
      and (_cursor is null or (o.created_at,o.id)<(_cursor,coalesce(_cursor_id,o.id)))
      and (_q is null or (_num is not null and o.order_number=_num) or o.customer_name ilike '%'||_q||'%'
        or (length(_q)>=4 and regexp_replace(o.customer_phone,'\D','','g') like '%'||regexp_replace(_q,'\D','','g')||'%'
          and private.has_permission('orders.view_customer_contact',_store)))
      and (not coalesce(_delayed_only,false) or (o.status not in ('entregue','retirado','recusado','cancelado') and o.eta_minutes is not null and now()>o.created_at+make_interval(mins=>o.eta_minutes+10)))
    order by o.created_at desc,o.id desc
    limit _lim
  ) t;

  return jsonb_build_object('storeId',_store,'orders',_rows,'limit',_lim);
end;
$$;

create or replace function public.get_my_store_order_detail(_store_id uuid, _order_id uuid)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public','private','pg_temp'
as $$
declare
  _store uuid;
  _o public.orders;
  _items jsonb;
  _contact boolean;
  _d public.deliveries;
  _payment_ready boolean;
begin
  _store:=private.resolve_store(_store_id);
  if not private.has_permission('orders.view_queue',_store) then raise exception 'FORBIDDEN' using errcode='P0001'; end if;
  select * into _o from public.orders o where o.id=_order_id and o.store_id=_store;
  if not found then raise exception 'NOT_FOUND' using errcode='P0001'; end if;
  _contact:=private.has_permission('orders.view_customer_contact',_store);
  _payment_ready:=private.order_payment_operational_ready(_o.payment_method_kind,_o.payment_status);
  if _o.fulfillment='entrega' then select * into _d from public.deliveries d where d.store_id=_store and d.order_id=_o.id; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'productName',i.product_name,'variantName',i.variant_name,'quantity',i.quantity,
    'pricingUnit',i.pricing_unit::text,'unitPrice',i.unit_price,'lineTotal',i.line_total,'notes',i.notes,
    'options',coalesce((select jsonb_agg(jsonb_build_object('groupName',op.group_name,'optionName',op.option_name,'quantity',op.quantity) order by op.group_name,op.option_name)
      from public.order_item_options op where op.order_item_id=i.id and op.store_id=i.store_id),'[]'::jsonb)
  ) order by i.sort_order),'[]'::jsonb)
  into _items from public.order_items i where i.order_id=_o.id and i.store_id=_store;

  return jsonb_build_object(
    'id',_o.id,'orderNumber',_o.order_number,'createdAt',_o.created_at,'updatedAt',greatest(_o.updated_at,coalesce(_d.updated_at,_o.updated_at)),
    'status',_o.status::text,'publicCode',private.public_order_status_code(_o.status),'fulfillment',_o.fulfillment::text,'version',_o.version,'etaMinutes',_o.eta_minutes,
    'channel',_o.source,
    'external',(select jsonb_build_object('channel',eo.channel,'externalOrderId',eo.external_order_id,
      'displayId',eo.external_display_id,'deliveryBy',eo.delivery_by,'orderType',eo.order_type)
      from public.external_orders eo where eo.order_id=_o.id),
    'customer',jsonb_build_object('firstName',split_part(btrim(_o.customer_name),' ',1),'fullName',case when _contact then _o.customer_name else null end,
      'phone',case when _contact then coalesce(_o.customer_phone_display,_o.customer_phone) else null end),
    'delivery',case when _o.fulfillment='entrega' then jsonb_build_object('neighborhood',_o.neighborhood_snapshot,
      'address',case when _contact then _o.address_snapshot else null end,'route',private.delivery_route_operational_projection(_d.id)) else null end,
    'items',_items,'notes',_o.customer_notes,
    'payment',jsonb_build_object(
      'label',_o.payment_method_label,'kind',_o.payment_method_kind,'changeFor',_o.change_for,
      'needsChange',_o.payment_needs_change,'instructions',_o.payment_instructions,
      'status',_o.payment_status,'provider',_o.payment_provider,'operationalReady',_payment_ready
    ),
    'totals',jsonb_build_object('subtotal',_o.items_subtotal,'deliveryFee',_o.delivery_fee,'discount',_o.discount_total,'total',_o.total_amount),
    'resolution',jsonb_build_object('reasonCode',_o.reason_code,'internalNote',_o.internal_note,'customerMessage',_o.customer_visible_message),
    'isDelayed',(_o.status not in ('entregue','retirado','recusado','cancelado') and _o.eta_minutes is not null and now()>_o.created_at+make_interval(mins=>_o.eta_minutes+10)),
    'allowedActions',case when _payment_ready then to_jsonb(private.order_allowed_actions(_o.status,_o.fulfillment,_store)) else '[]'::jsonb end
  );
end;
$$;

COMMENT ON TABLE public.external_order_status_sync IS
  'Lote H: caixa de saida de status para os marketplaces — a transicao interna vira acao da API do canal, drenada pela Edge worker com retry e backoff.';
