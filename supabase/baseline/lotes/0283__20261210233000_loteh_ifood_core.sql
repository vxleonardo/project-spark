-- LOTE H (melhoria Comandiva) — integracao iFood, NUCLEO (decisao do dono,
-- 10/12/2026: "ja programa ai"). Desenho aderente ao contrato publico da
-- Merchant API do iFood (developer.ifood.com.br, lido em 10/12/2026):
-- eventos {id, code, fullCode, orderId, merchantId, salesChannel,
-- createdAt, metadata} chegam por webhook OU polling (GET
-- /order/v1.0/orders:polling, ack via POST /order/v1.0/orders:acknowledgment);
-- detalhes via GET /order/v1.0/orders/{id}; status volta por
-- /confirm, /startPreparation, /readyToPickup, /dispatch e
-- /requestCancellation. O nucleo de ingestao e generico por canal
-- (channel='ifood') e segue o vocabulario do padrao Open Delivery
-- (Abrasel) — pedido nasce no marketplace, e anunciado por evento e o
-- snapshot e importado — para a Keeta reaproveitar a mesma espinha.
--
-- Pecas deste lote:
--  1. public.store_channel_links — vinculo loja x merchant do canal, com
--     estado de autorizacao (aguardando_autorizacao -> ativo | erro;
--     desvinculado). Tokens por loja ficam FORA do schema public:
--     private.channel_link_secrets (sem grant para papeis do app).
--  2. public.external_orders — espelho do pedido externo: UNIQUE
--     (channel, external_order_id) e a idempotencia dura da ingestao;
--     orders.idempotency_key='ifood:<external_id>' e o segundo cadeado.
--  3. public.external_order_events — caixa de entrada de eventos do
--     canal (webhook e polling caem aqui), UNIQUE (channel,
--     external_event_id): reenvio do mesmo evento NUNCA reprocessa.
--  4. orders.source ganha 'ifood' no CHECK.
--  5. private.ensure_delivery_for_order: pedido iFood com entrega do
--     PROPRIO iFood (delivery_by='IFOOD') nao cria entrega interna —
--     nao ha entregador da loja para despachar. Entrega MERCHANT segue
--     o fluxo normal de entregadores da loja.
--  6. private.ingest_external_order — importa o snapshot do pedido para
--     o MESMO modelo de pedidos da loja (cozinha/entrega identicos),
--     com source='ifood'. Precos sao os do canal (congelados no
--     payload), NAO passam pelo motor de precos da loja; taxas
--     adicionais do canal sao somadas a taxa de entrega e beneficios
--     viram desconto, para fechar a identidade de totais do modelo
--     (total = subtotal + taxa - desconto); o payload cru fica
--     preservado em external_orders.raw_payload.
--  7. private.apply_external_order_event — aplica eventos de status do
--     canal sobre o pedido interno (cancelamento externo cancela
--     dentro; CONCLUDED conclui; etc.), sempre para frente, sem
--     ressuscitar estado final. Mudancas vindas do canal marcam a
--     sessao com comandiva.external_origin='on' para o gatilho de
--     saida (lote 0284) nao ecoar o status de volta ao iFood.
--  8. Wrappers public.* somente service_role para as Edge Functions
--     (comandiva-ifood-webhook / comandiva-ifood-worker): ingestao,
--     aplicacao de evento, leitura/rotacao de credenciais do vinculo e
--     lista de vinculos ativos. Sem credencial do app iFood (env das
--     Edge Functions), as funcoes respondem, mas o trabalhador nem
--     chama o banco: a prontidao e verificada na borda (padrao F5).

-- ---------------------------------------------------------------------
-- 1. Vinculo loja x canal
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.store_channel_links (
  id                    uuid NOT NULL DEFAULT gen_random_uuid(),
  store_id              uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  channel               text NOT NULL,
  external_merchant_id  text,
  external_merchant_name text,
  status                text NOT NULL DEFAULT 'aguardando_autorizacao',
  last_event_at         timestamptz,
  last_poll_at          timestamptz,
  last_error            text,
  authorized_at         timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_channel_links_pkey PRIMARY KEY (id),
  CONSTRAINT store_channel_links_store_channel_unique UNIQUE (store_id, channel),
  CONSTRAINT store_channel_links_status_check CHECK (
    status IN ('aguardando_autorizacao','ativo','erro','desvinculado')
  ),
  CONSTRAINT store_channel_links_channel_check CHECK (channel IN ('ifood'))
);
CREATE UNIQUE INDEX IF NOT EXISTS store_channel_links_merchant_uidx
  ON public.store_channel_links (channel, external_merchant_id)
  WHERE external_merchant_id IS NOT NULL AND status <> 'desvinculado';

ALTER TABLE public.store_channel_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.store_channel_links FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.store_channel_links TO service_role;

-- Tokens por loja (modelo distribuido do iFood): fora do alcance de
-- qualquer papel do app; so funcoes private SECURITY DEFINER e o
-- service_role (Edge) enxergam, via wrappers controlados.
CREATE TABLE IF NOT EXISTS private.channel_link_secrets (
  link_id       uuid NOT NULL PRIMARY KEY REFERENCES public.store_channel_links(id) ON DELETE CASCADE,
  access_token  text,
  refresh_token text,
  expires_at    timestamptz,
  updated_at    timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON TABLE private.channel_link_secrets FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- 2. Pedidos externos (espelho + idempotencia)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.external_orders (
  id                 uuid NOT NULL DEFAULT gen_random_uuid(),
  store_id           uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  channel            text NOT NULL,
  external_order_id  text NOT NULL,
  external_display_id text,
  order_id           uuid NOT NULL,
  order_type         text,
  delivery_by        text,
  sales_channel      text,
  external_created_at timestamptz,
  last_event_code    text,
  last_event_at      timestamptz,
  raw_payload        jsonb NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT external_orders_pkey PRIMARY KEY (id),
  CONSTRAINT external_orders_channel_external_unique UNIQUE (channel, external_order_id),
  CONSTRAINT external_orders_order_unique UNIQUE (order_id),
  CONSTRAINT external_orders_order_store_fk FOREIGN KEY (order_id, store_id)
    REFERENCES public.orders(id, store_id) ON DELETE CASCADE,
  CONSTRAINT external_orders_delivery_by_check CHECK (
    delivery_by IS NULL OR delivery_by IN ('IFOOD','MERCHANT')
  )
);
ALTER TABLE public.external_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.external_orders FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.external_orders TO service_role;

-- ---------------------------------------------------------------------
-- 3. Caixa de entrada de eventos do canal
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.external_order_events (
  id                 uuid NOT NULL DEFAULT gen_random_uuid(),
  store_id           uuid REFERENCES public.stores(id) ON DELETE SET NULL,
  channel            text NOT NULL,
  external_event_id  text NOT NULL,
  external_order_id  text,
  order_id           uuid,
  code               text,
  full_code          text,
  source             text NOT NULL DEFAULT 'webhook',
  status             text NOT NULL DEFAULT 'pendente',
  error              text,
  payload            jsonb NOT NULL,
  received_at        timestamptz NOT NULL DEFAULT now(),
  processed_at       timestamptz,
  CONSTRAINT external_order_events_pkey PRIMARY KEY (id),
  CONSTRAINT external_order_events_channel_event_unique UNIQUE (channel, external_event_id),
  CONSTRAINT external_order_events_source_check CHECK (source IN ('webhook','polling')),
  CONSTRAINT external_order_events_status_check CHECK (
    status IN ('pendente','processado','ignorado','falhou')
  )
);
CREATE INDEX IF NOT EXISTS external_order_events_order_idx
  ON public.external_order_events (channel, external_order_id, received_at);
ALTER TABLE public.external_order_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.external_order_events FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.external_order_events TO service_role;

-- ---------------------------------------------------------------------
-- 4. orders.source aceita o canal
-- ---------------------------------------------------------------------
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_source_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_source_check
  CHECK (source IN ('publico','loja','admin','ifood'));

-- ---------------------------------------------------------------------
-- 5. Entrega do proprio iFood nao cria entrega interna
-- (corpo identico ao do lote 0033 + a guarda do canal)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.ensure_delivery_for_order(_store_id uuid, _order_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE
  _o public.orders;
  _delivery_id uuid;
BEGIN
  SELECT * INTO _o FROM public.orders o WHERE o.id = _order_id AND o.store_id = _store_id;
  IF NOT FOUND OR _o.fulfillment <> 'entrega' THEN
    RETURN NULL;   -- retirada nunca cria entrega
  END IF;

  -- LOTE H: quem entrega e o iFood (delivery_by='IFOOD') — a loja nao
  -- despacha entregador proprio para esse pedido.
  IF EXISTS (
    SELECT 1 FROM public.external_orders eo
     WHERE eo.order_id = _order_id AND eo.delivery_by = 'IFOOD'
  ) THEN
    RETURN NULL;
  END IF;

  SELECT d.id INTO _delivery_id FROM public.deliveries d
   WHERE d.store_id = _store_id AND d.order_id = _order_id;
  IF _delivery_id IS NOT NULL THEN
    RETURN _delivery_id;
  END IF;

  INSERT INTO public.deliveries (store_id, order_id, status)
  VALUES (_store_id, _order_id, 'pendente')
  ON CONFLICT (store_id, order_id) DO NOTHING
  RETURNING id INTO _delivery_id;

  IF _delivery_id IS NULL THEN
    SELECT d.id INTO _delivery_id FROM public.deliveries d
     WHERE d.store_id = _store_id AND d.order_id = _order_id;
    RETURN _delivery_id;
  END IF;

  INSERT INTO public.audit_logs (store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
  VALUES (_store_id, auth.uid(), 'sistema', 'delivery.created', 'deliveries', _delivery_id,
          jsonb_build_object('orderId', _order_id));

  PERFORM private.emit_store_event(_store_id, 'delivery', _delivery_id, 'delivery.created', 1);
  RETURN _delivery_id;
END;
$$;
REVOKE ALL ON FUNCTION private.ensure_delivery_for_order(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- 6. Ingestao do snapshot do pedido externo
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.ingest_external_order(_channel text, _payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path TO 'public', 'private', 'extensions', 'pg_temp'
AS $$
DECLARE
  _merchant_id text := nullif(btrim(coalesce(_payload#>>'{merchant,id}', '')), '');
  _external_id text := nullif(btrim(coalesce(_payload->>'id', '')), '');
  _link   public.store_channel_links;
  _store  uuid;
  _existing public.external_orders;
  _order_existing public.orders;
  _order_type text := upper(coalesce(_payload->>'orderType', 'DELIVERY'));
  _fulfillment public.fulfillment_type;
  _delivery_by text := CASE
    WHEN _order_type = 'DELIVERY' THEN upper(coalesce(_payload#>>'{delivery,deliveredBy}', 'IFOOD'))
    ELSE NULL END;
  _cust_name text := btrim(coalesce(_payload#>>'{customer,name}', ''));
  _phone_raw text := coalesce(_payload#>>'{customer,phone,number}', '');
  _phone text;
  _customer uuid;
  _addr jsonb;
  _subtotal numeric := 0; _fee numeric := 0; _addfees numeric := 0;
  _discount numeric := 0; _total numeric := 0;
  _pay_label text; _pay_kind text; _pay_status text := 'not_applicable';
  _paid_cents integer := NULL;
  _prepaid numeric := coalesce((_payload#>>'{payments,prepaid}')::numeric, 0);
  _method jsonb := coalesce(_payload#>'{payments,methods,0}', '{}'::jsonb);
  _item jsonb; _opt jsonb; _sort int := 0;
  _number int; _order uuid; _item_id uuid;
  _eta int := NULL;
BEGIN
  IF _channel IS NULL OR _external_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_payload');
  END IF;
  IF _merchant_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'merchant_missing');
  END IF;

  SELECT * INTO _link FROM public.store_channel_links l
   WHERE l.channel = _channel AND l.external_merchant_id = _merchant_id
     AND l.status = 'ativo';
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'merchant_not_linked');
  END IF;
  _store := _link.store_id;

  PERFORM pg_advisory_xact_lock(hashtextextended('external:' || _channel || ':' || _external_id, 0));

  SELECT * INTO _existing FROM public.external_orders eo
   WHERE eo.channel = _channel AND eo.external_order_id = _external_id;
  IF FOUND THEN
    SELECT * INTO _order_existing FROM public.orders o WHERE o.id = _existing.order_id;
    RETURN jsonb_build_object('ok', true, 'replayed', true,
      'orderId', _existing.order_id,
      'orderNumber', _order_existing.order_number,
      'status', _order_existing.status::text);
  END IF;

  _fulfillment := CASE WHEN _order_type = 'DELIVERY' THEN 'entrega' ELSE 'retirada' END::public.fulfillment_type;
  IF _delivery_by IS NOT NULL AND _delivery_by NOT IN ('IFOOD','MERCHANT') THEN
    _delivery_by := 'IFOOD';
  END IF;

  -- Cliente: reusa por (loja, telefone) quando o telefone e valido;
  -- telefone virtual do canal (0800 etc.) nao normaliza e o cliente
  -- nasce sem telefone, como no checkout publico sem telefone.
  _phone := private.normalize_phone(_phone_raw);
  IF _cust_name = '' THEN _cust_name := 'Cliente iFood'; END IF;

  IF _phone IS NOT NULL THEN
    SELECT c.id INTO _customer FROM public.customers c
     WHERE c.store_id = _store AND c.phone = _phone LIMIT 1;
  END IF;
  IF _customer IS NULL THEN
    INSERT INTO public.customers (store_id, first_name, phone)
    VALUES (_store,
            left(split_part(_cust_name, ' ', 1), 60),
            _phone)
    RETURNING id INTO _customer;
  END IF;

  -- Endereco de entrega como snapshot (mesmas chaves do checkout).
  IF _fulfillment = 'entrega' THEN
    _addr := jsonb_build_object(
      'neighborhoodName', nullif(btrim(coalesce(_payload#>>'{delivery,deliveryAddress,neighborhood}', '')), ''),
      'street', nullif(btrim(coalesce(_payload#>>'{delivery,deliveryAddress,streetName}', '')), ''),
      'number', nullif(btrim(coalesce(_payload#>>'{delivery,deliveryAddress,streetNumber}', '')), ''),
      'complement', nullif(btrim(coalesce(_payload#>>'{delivery,deliveryAddress,complement}', '')), ''),
      'reference', nullif(btrim(coalesce(_payload#>>'{delivery,deliveryAddress,reference}', '')), ''),
      'formattedAddress', nullif(btrim(coalesce(_payload#>>'{delivery,deliveryAddress,formattedAddress}', '')), ''),
      'postalCode', nullif(btrim(coalesce(_payload#>>'{delivery,deliveryAddress,postalCode}', '')), ''),
      'city', nullif(btrim(coalesce(_payload#>>'{delivery,deliveryAddress,city}', '')), ''),
      'state', nullif(btrim(coalesce(_payload#>>'{delivery,deliveryAddress,state}', '')), ''),
      'latitude', nullif(_payload#>>'{delivery,deliveryAddress,coordinates,latitude}', '')::numeric,
      'longitude', nullif(_payload#>>'{delivery,deliveryAddress,coordinates,longitude}', '')::numeric
    );
  END IF;

  -- Totais do canal (congelados): taxas adicionais somam na taxa para
  -- fechar a identidade do modelo; retirada nao tem taxa.
  _subtotal := private.money(coalesce((_payload#>>'{total,subTotal}')::numeric, 0));
  _addfees := private.money(coalesce((
    SELECT sum((f->>'value')::numeric) FROM jsonb_array_elements(coalesce(_payload->'additionalFees', '[]'::jsonb)) f
  ), 0));
  IF _fulfillment = 'entrega' THEN
    _fee := private.money(coalesce((_payload#>>'{total,deliveryFee}')::numeric, 0) + _addfees);
  ELSE
    _fee := 0;
    _subtotal := private.money(_subtotal + _addfees);
  END IF;
  _discount := least(private.money(coalesce((_payload#>>'{total,benefits}')::numeric, 0)), _subtotal + _fee);
  _total := private.money(_subtotal + _fee - _discount);

  -- Pagamento: pre-pago no canal = pago; senao, o rotulo segue o metodo.
  _pay_label := CASE
    WHEN _prepaid > 0 THEN 'Pago pelo iFood'
    ELSE 'iFood · ' || coalesce(nullif(_method->>'method', ''), 'a receber')
  END;
  _pay_kind := CASE WHEN _prepaid > 0 THEN 'ifood_online' ELSE 'ifood_offline' END;
  IF _prepaid > 0 THEN
    _pay_status := 'paid';
    _paid_cents := round(_prepaid * 100)::int;
  END IF;

  -- ETA a partir do horario prometido de entrega, quando houver.
  IF nullif(_payload#>>'{delivery,deliveryDateTime}', '') IS NOT NULL THEN
    _eta := greatest(0, round(extract(epoch FROM
      ((_payload#>>'{delivery,deliveryDateTime}')::timestamptz - now())) / 60)::int);
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('order_number:' || _store::text, 0));
  SELECT coalesce(max(o.order_number), 0) + 1 INTO _number
    FROM public.orders o WHERE o.store_id = _store;

  INSERT INTO public.orders (
    store_id, order_number, customer_id, customer_name, customer_phone,
    customer_phone_display, fulfillment, status, address_snapshot,
    neighborhood_snapshot, payment_method_label, payment_method_kind,
    payment_status, payment_provider, paid_amount_cents, paid_at,
    items_subtotal, delivery_fee, discount_total, total_amount,
    eta_minutes, customer_notes, idempotency_key, request_hash, source
  ) VALUES (
    _store, _number, _customer, left(_cust_name, 120), _phone,
    nullif(btrim(_phone_raw), ''), _fulfillment, 'aguardando_confirmacao',
    _addr,
    CASE WHEN _fulfillment = 'entrega' THEN _addr->>'neighborhoodName' ELSE NULL END,
    _pay_label, _pay_kind,
    _pay_status, 'ifood', _paid_cents,
    CASE WHEN _pay_status = 'paid' THEN now() ELSE NULL END,
    _subtotal, _fee, _discount, _total,
    _eta, nullif(btrim(coalesce(_payload#>>'{delivery,observations}', '')), ''),
    _channel || ':' || _external_id,
    encode(sha256(convert_to(_payload::text, 'UTF8')), 'hex'),
    'ifood'
  ) RETURNING id INTO _order;

  FOR _item IN SELECT value FROM jsonb_array_elements(coalesce(_payload->'items', '[]'::jsonb)) AS t(value)
  LOOP
    _sort := _sort + 1;
    INSERT INTO public.order_items (
      store_id, order_id, product_name, unit_price, quantity,
      options_total, line_total, notes, sort_order
    ) VALUES (
      _store, _order,
      left(coalesce(nullif(btrim(_item->>'name'), ''), 'Item iFood'), 200),
      private.money(coalesce((_item->>'unitPrice')::numeric, 0)),
      coalesce((_item->>'quantity')::numeric, 1),
      private.money(coalesce((_item->>'optionsPrice')::numeric, 0)),
      private.money(coalesce((_item->>'totalPrice')::numeric,
        coalesce((_item->>'unitPrice')::numeric, 0) * coalesce((_item->>'quantity')::numeric, 1))),
      nullif(btrim(coalesce(_item->>'observations', '')), ''),
      _sort
    ) RETURNING id INTO _item_id;

    FOR _opt IN SELECT value FROM jsonb_array_elements(coalesce(_item->'options', '[]'::jsonb)) AS t(value)
    LOOP
      INSERT INTO public.order_item_options (
        store_id, order_item_id, group_name, option_name, additional_price, quantity
      ) VALUES (
        _store, _item_id, 'Complementos',
        left(coalesce(nullif(btrim(_opt->>'name'), ''), 'Complemento'), 200),
        private.money(coalesce((_opt->>'unitPrice')::numeric, 0)),
        greatest(1, coalesce((_opt->>'quantity')::int, 1))
      );
    END LOOP;
  END LOOP;

  INSERT INTO public.external_orders (
    store_id, channel, external_order_id, external_display_id, order_id,
    order_type, delivery_by, sales_channel, external_created_at, raw_payload
  ) VALUES (
    _store, _channel, _external_id, nullif(_payload->>'displayId', ''), _order,
    _order_type, _delivery_by, nullif(_payload->>'salesChannel', ''),
    nullif(_payload->>'createdAt', '')::timestamptz, _payload
  );

  INSERT INTO public.order_status_history (store_id, order_id, from_status, to_status, actor_kind, reason)
  VALUES (_store, _order, NULL, 'aguardando_confirmacao', 'sistema',
          'pedido recebido pelo ' || _channel);

  UPDATE public.store_channel_links l
     SET last_event_at = now(), updated_at = now()
   WHERE l.id = _link.id;

  PERFORM private.emit_store_event(_store, 'order', _order, 'order.created', 1);

  RETURN jsonb_build_object('ok', true, 'replayed', false,
    'orderId', _order, 'orderNumber', _number, 'status', 'aguardando_confirmacao');
END;
$$;
REVOKE ALL ON FUNCTION private.ingest_external_order(text, jsonb) FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- 7. Aplicacao de eventos de status do canal sobre o pedido interno
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.apply_external_order_event(
  _channel text, _event jsonb, _source text
) RETURNS jsonb
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE
  _event_id text := coalesce(nullif(_event->>'id', ''),
    'synth:' || coalesce(_event->>'orderId', '') || ':' || coalesce(_event->>'fullCode', _event->>'code', '')
      || ':' || coalesce(_event->>'createdAt', ''));
  _code text := upper(coalesce(_event->>'fullCode', _event->>'code', ''));
  _merchant_id text := nullif(_event->>'merchantId', '');
  _external_id text := nullif(_event->>'orderId', '');
  _row public.external_order_events;
  _link public.store_channel_links;
  _ext public.external_orders;
  _o public.orders;
  _to public.order_status := NULL;
  _final boolean;
BEGIN
  INSERT INTO public.external_order_events
    (channel, external_event_id, external_order_id, code, full_code, source, payload)
  VALUES (_channel, _event_id, _external_id, _event->>'code', _event->>'fullCode',
          coalesce(_source, 'webhook'), _event)
  ON CONFLICT (channel, external_event_id) DO NOTHING
  RETURNING * INTO _row;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', true, 'status', 'duplicate');
  END IF;

  IF _code IN ('PLACED','PLC') THEN
    -- PLACED sozinho nao tem os itens: quem chama busca os detalhes e
    -- usa ifood_ingest_order. Aqui fica registrado como falha tratavel.
    UPDATE public.external_order_events
       SET status = 'falhou', error = 'details_required', processed_at = now()
     WHERE id = _row.id;
    RETURN jsonb_build_object('ok', false, 'status', 'failed', 'error', 'details_required');
  END IF;

  SELECT * INTO _link FROM public.store_channel_links l
   WHERE l.channel = _channel AND l.external_merchant_id = _merchant_id
     AND l.status = 'ativo';
  IF NOT FOUND THEN
    UPDATE public.external_order_events
       SET status = 'falhou', error = 'merchant_not_linked', processed_at = now()
     WHERE id = _row.id;
    RETURN jsonb_build_object('ok', false, 'status', 'failed', 'error', 'merchant_not_linked');
  END IF;

  SELECT * INTO _ext FROM public.external_orders eo
   WHERE eo.channel = _channel AND eo.external_order_id = _external_id;
  IF NOT FOUND THEN
    UPDATE public.external_order_events
       SET status = 'ignorado', error = 'order_not_ingested', processed_at = now(),
           store_id = _link.store_id
     WHERE id = _row.id;
    RETURN jsonb_build_object('ok', true, 'status', 'ignored', 'error', 'order_not_ingested');
  END IF;

  SELECT * INTO _o FROM public.orders o WHERE o.id = _ext.order_id FOR UPDATE;
  _final := _o.status IN ('entregue','retirado','recusado','cancelado');

  _to := CASE
    WHEN _code IN ('CONFIRMED','CFM') AND _o.status = 'aguardando_confirmacao' THEN 'aceito'
    WHEN _code IN ('CANCELLED','CAN') AND NOT _final THEN 'cancelado'
    WHEN _code IN ('READY_TO_PICKUP','RTP') AND _o.fulfillment = 'entrega'
         AND _o.status IN ('aceito','em_preparo','pronto') THEN 'aguardando_entregador'
    WHEN _code IN ('READY_TO_PICKUP','RTP') AND _o.fulfillment = 'retirada'
         AND _o.status IN ('aceito','em_preparo','pronto') THEN 'aguardando_retirada'
    WHEN _code IN ('DISPATCHED','DSP') AND _o.fulfillment = 'entrega'
         AND _o.status IN ('aceito','em_preparo','pronto','aguardando_entregador') THEN 'saiu_para_entrega'
    WHEN _code IN ('CONCLUDED','CON') AND _o.fulfillment = 'entrega' AND NOT _final THEN 'entregue'
    WHEN _code IN ('CONCLUDED','CON') AND _o.fulfillment = 'retirada' AND NOT _final THEN 'retirado'
    ELSE NULL
  END::public.order_status;

  IF _to IS NOT NULL THEN
    -- Marca a origem externa: o gatilho de saida (lote 0284) nao ecoa.
    PERFORM set_config('comandiva.external_origin', 'on', true);
    UPDATE public.orders o
       SET status = _to,
           version = o.version + 1,
           updated_at = now(),
           accepted_at = CASE WHEN _to = 'aceito' THEN now() ELSE o.accepted_at END,
           ready_at = CASE WHEN _to IN ('aguardando_entregador','aguardando_retirada') THEN now() ELSE o.ready_at END,
           finished_at = CASE WHEN _to IN ('entregue','retirado','cancelado') THEN now() ELSE o.finished_at END,
           cancellation_reason = CASE WHEN _to = 'cancelado'
             THEN left(coalesce(_event#>>'{metadata,CANCEL_REASON}', 'cancelado pelo ' || _channel), 300)
             ELSE o.cancellation_reason END
     WHERE o.id = _o.id AND o.store_id = _o.store_id;

    INSERT INTO public.order_status_history (store_id, order_id, from_status, to_status, actor_kind, reason)
    VALUES (_o.store_id, _o.id, _o.status, _to, 'sistema', 'evento ' || _channel || ' ' || _code);

    IF _to = 'cancelado' AND _o.fulfillment = 'entrega' THEN
      UPDATE public.deliveries d
         SET status = 'cancelada', cancelled_at = now(), version = d.version + 1, updated_at = now()
       WHERE d.store_id = _o.store_id AND d.order_id = _o.id
         AND d.status NOT IN ('concluida','cancelada');
    END IF;

    PERFORM private.emit_store_event(_o.store_id, 'order', _o.id, 'order.status_changed', _o.version + 1);
    -- Limpa a marca na mesma transacao: quem chamou pode seguir operando
    -- o pedido na mesma sessao sem suprimir a caixa de saida sem querer.
    PERFORM set_config('comandiva.external_origin', 'off', true);
  END IF;

  UPDATE public.external_orders eo
     SET last_event_code = _code, last_event_at = now(), updated_at = now()
   WHERE eo.id = _ext.id;
  UPDATE public.store_channel_links l
     SET last_event_at = now(), updated_at = now()
   WHERE l.id = _link.id;
  UPDATE public.external_order_events
     SET status = 'processado', processed_at = now(), store_id = _link.store_id, order_id = _ext.order_id
   WHERE id = _row.id;

  RETURN jsonb_build_object('ok', true, 'status', 'processed',
    'orderId', _ext.order_id,
    'appliedTransition', CASE WHEN _to IS NULL THEN NULL ELSE _o.status::text || '->' || _to::text END);
END;
$$;
REVOKE ALL ON FUNCTION private.apply_external_order_event(text, jsonb, text) FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- 8. Wrappers de servico (Edge Functions) — somente service_role
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ifood_ingest_order(_order_payload jsonb, _event jsonb, _source text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE _res jsonb; _event_id text;
BEGIN
  _res := private.ingest_external_order('ifood', _order_payload);
  IF _event IS NOT NULL THEN
    _event_id := coalesce(nullif(_event->>'id', ''),
      'synth:' || coalesce(_event->>'orderId', '') || ':PLACED:' || coalesce(_event->>'createdAt', ''));
    INSERT INTO public.external_order_events
      (store_id, channel, external_event_id, external_order_id, order_id, code, full_code, source, status, error, processed_at, payload)
    VALUES ((SELECT eo.store_id FROM public.external_orders eo
              WHERE eo.order_id = (_res->>'orderId')::uuid),
            'ifood', _event_id, _event->>'orderId', (_res->>'orderId')::uuid,
            _event->>'code', _event->>'fullCode', coalesce(_source, 'webhook'),
            CASE WHEN (_res->>'ok')::boolean THEN 'processado' ELSE 'falhou' END,
            CASE WHEN (_res->>'ok')::boolean THEN NULL ELSE _res->>'error' END,
            now(), _event)
    ON CONFLICT (channel, external_event_id) DO NOTHING;
  END IF;
  RETURN _res;
END;
$$;

CREATE OR REPLACE FUNCTION public.ifood_apply_event(_event jsonb, _source text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
BEGIN
  RETURN private.apply_external_order_event('ifood', _event, _source);
END;
$$;

CREATE OR REPLACE FUNCTION public.ifood_active_links()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
BEGIN
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'linkId', l.id, 'storeId', l.store_id,
      'merchantId', l.external_merchant_id,
      'merchantName', l.external_merchant_name,
      'hasRefreshToken', (s.refresh_token IS NOT NULL),
      'tokenExpiresAt', s.expires_at,
      'lastPollAt', l.last_poll_at
    ) ORDER BY l.created_at)
    FROM public.store_channel_links l
    LEFT JOIN private.channel_link_secrets s ON s.link_id = l.id
    WHERE l.channel = 'ifood' AND l.status = 'ativo'
  ), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.ifood_get_link_credentials(_link_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE _s private.channel_link_secrets;
BEGIN
  SELECT * INTO _s FROM private.channel_link_secrets s WHERE s.link_id = _link_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('found', false); END IF;
  RETURN jsonb_build_object('found', true,
    'accessToken', _s.access_token, 'refreshToken', _s.refresh_token,
    'expiresAt', _s.expires_at);
END;
$$;

CREATE OR REPLACE FUNCTION public.ifood_update_link_tokens(
  _link_id uuid, _access_token text, _refresh_token text, _expires_at timestamptz
) RETURNS jsonb
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
BEGIN
  INSERT INTO private.channel_link_secrets (link_id, access_token, refresh_token, expires_at, updated_at)
  VALUES (_link_id, _access_token, _refresh_token, _expires_at, now())
  ON CONFLICT (link_id) DO UPDATE
    SET access_token = EXCLUDED.access_token,
        refresh_token = coalesce(EXCLUDED.refresh_token, private.channel_link_secrets.refresh_token),
        expires_at = EXCLUDED.expires_at,
        updated_at = now();
  UPDATE public.store_channel_links l
     SET status = 'ativo', authorized_at = coalesce(l.authorized_at, now()),
         last_error = NULL, updated_at = now()
   WHERE l.id = _link_id AND l.status = 'aguardando_autorizacao';
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.ifood_mark_link_polled(_link_id uuid, _error text)
RETURNS void
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
BEGIN
  UPDATE public.store_channel_links l
     SET last_poll_at = now(),
         last_error = _error,
         status = CASE WHEN _error IS NULL THEN l.status ELSE 'erro' END,
         updated_at = now()
   WHERE l.id = _link_id;
END;
$$;

REVOKE ALL ON FUNCTION public.ifood_ingest_order(jsonb, jsonb, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ifood_apply_event(jsonb, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ifood_active_links() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ifood_get_link_credentials(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ifood_update_link_tokens(uuid, text, text, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ifood_mark_link_polled(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ifood_ingest_order(jsonb, jsonb, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.ifood_apply_event(jsonb, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.ifood_active_links() TO service_role;
GRANT EXECUTE ON FUNCTION public.ifood_get_link_credentials(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.ifood_update_link_tokens(uuid, text, text, timestamptz) TO service_role;
GRANT EXECUTE ON FUNCTION public.ifood_mark_link_polled(uuid, text) TO service_role;

COMMENT ON TABLE public.store_channel_links IS
  'Lote H: vinculo loja x canal externo de pedidos (hoje so ifood). Estado de autorizacao por loja; tokens ficam em private.channel_link_secrets.';
COMMENT ON TABLE public.external_orders IS
  'Lote H: espelho idempotente dos pedidos de marketplaces; order_id aponta para o pedido interno que roda no fluxo normal da loja.';
COMMENT ON TABLE public.external_order_events IS
  'Lote H: caixa de entrada de eventos dos canais (webhook + polling), com unicidade por (canal, evento) — reenvio nunca reprocessa.';
