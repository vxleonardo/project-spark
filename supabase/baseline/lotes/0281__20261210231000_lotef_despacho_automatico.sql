-- LOTE F3 (melhoria Comandiva) — despacho nos DOIS modos (decisao do
-- dono, 10/12/2026): a loja escolhe 'manual' (oferta/atribuicao pela tela,
-- comportamento atual) ou 'automatico'.
--
-- Modo automatico (private.auto_dispatch_delivery):
--   * Dispara por trigger quando uma entrega nasce 'pendente' sem
--     entregador (ensure_delivery_for_order) ou volta a 'pendente'
--     (ex.: recusa do entregador), quando o entregador fica online
--     (varredura da loja) e na varredura ao ligar o modo na configuracao.
--   * Elegiveis: entregadores da loja ativos, que aceitam entregas e com
--     presenca 'online' (janela de presenca existente); quem RECUSOU esta
--     entrega fica fora. Ranking: menos entregas ativas primeiro; desempate
--     por atribuicao mais antiga (quem esta ocioso ha mais tempo).
--   * A atribuicao espelha os escritos de set_delivery_courier (status
--     'atribuida', evento, auditoria com actor_kind='sistema', evento de
--     loja); os triggers existentes de push e de job de rota disparam
--     sozinhos a partir do UPDATE.
--   * DEGRADACAO SEM CHAVE: o despacho automatico depende da prontidao de
--     rotas (private.smart_delivery_routes_ready: entitlement + provedor
--     configurado com a chave ORS + loja georreferenciada). Sem prontidao,
--     NAO atribui: registra 'delivery.auto_dispatch_degraded' na auditoria
--     (uma vez por entrega) e a entrega segue o fluxo manual/oferta. A
--     tela de configuracoes expoe a prontidao (smartReady + motivo).
--   * A funcao NUNCA levanta excecao pro chamador: erro vira retorno
--     {dispatched:false} — despacho automatico nao quebra o fluxo do pedido.

ALTER TABLE public.stores
  ADD COLUMN IF NOT EXISTS delivery_dispatch_mode text NOT NULL DEFAULT 'manual';
DO $$ BEGIN
  ALTER TABLE public.stores
    ADD CONSTRAINT stores_delivery_dispatch_mode_check
    CHECK (delivery_dispatch_mode IN ('manual','automatico'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE OR REPLACE FUNCTION private.auto_dispatch_delivery(_delivery_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE
  _d public.deliveries; _s public.stores; _o public.orders;
  _pick uuid; _u public.deliveries;
BEGIN
  SELECT * INTO _d FROM public.deliveries d WHERE d.id = _delivery_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('dispatched', false, 'reason', 'not_found'); END IF;
  IF _d.courier_id IS NOT NULL OR _d.status <> 'pendente' THEN
    RETURN jsonb_build_object('dispatched', false, 'reason', 'not_pending');
  END IF;
  SELECT * INTO _s FROM public.stores s WHERE s.id = _d.store_id;
  IF _s.delivery_dispatch_mode <> 'automatico' THEN
    RETURN jsonb_build_object('dispatched', false, 'reason', 'manual_mode');
  END IF;
  SELECT * INTO _o FROM public.orders o WHERE o.id = _d.order_id AND o.store_id = _d.store_id;
  IF NOT FOUND OR _o.status NOT IN ('pronto','aguardando_entregador') THEN
    RETURN jsonb_build_object('dispatched', false, 'reason', 'order_not_ready');
  END IF;

  IF NOT private.smart_delivery_routes_ready(_d.store_id) THEN
    -- Degrada com elegancia: registra uma vez e deixa a oferta manual seguir.
    IF NOT EXISTS (
      SELECT 1 FROM public.audit_logs a
       WHERE a.store_id = _d.store_id AND a.entity = 'deliveries'
         AND a.entity_id = _d.id AND a.action = 'delivery.auto_dispatch_degraded'
    ) THEN
      INSERT INTO public.audit_logs (store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
      VALUES (_d.store_id, NULL, 'sistema', 'delivery.auto_dispatch_degraded', 'deliveries', _d.id,
              jsonb_build_object('orderId', _d.order_id, 'reason', 'routes_not_ready',
                                 'provider', private.current_smart_delivery_provider()));
    END IF;
    RETURN jsonb_build_object('dispatched', false, 'reason', 'routes_not_ready');
  END IF;

  SELECT c.id INTO _pick
    FROM public.couriers c
   WHERE c.store_id = _d.store_id
     AND c.status = 'ativo'
     AND c.can_accept_deliveries
     AND private.courier_presence_status(c.is_online, c.last_seen_at) = 'online'
     AND NOT EXISTS (
       SELECT 1 FROM public.audit_logs a
       JOIN public.courier_auth_identities i
         ON i.auth_user_id = a.actor_user_id AND i.store_id = _d.store_id
      WHERE a.store_id = _d.store_id AND a.entity = 'deliveries'
        AND a.entity_id = _d.id AND a.action = 'delivery.declined'
        AND i.courier_id = c.id
     )
   ORDER BY
     (SELECT count(*) FROM public.deliveries dd
       WHERE dd.courier_id = c.id AND dd.store_id = _d.store_id
         AND dd.status IN ('atribuida','aceita','coletada','em_rota','retornando_loja')) ASC,
     (SELECT max(dd.assigned_at) FROM public.deliveries dd
       WHERE dd.courier_id = c.id AND dd.store_id = _d.store_id) ASC NULLS FIRST,
     c.created_at ASC
   LIMIT 1;

  IF _pick IS NULL THEN
    RETURN jsonb_build_object('dispatched', false, 'reason', 'no_eligible_courier');
  END IF;

  UPDATE public.deliveries d
     SET courier_id = _pick,
         status = 'atribuida',
         assigned_at = now(),
         accepted_at = NULL,
         assigned_by_user_id = NULL,
         version = d.version + 1,
         updated_at = now()
   WHERE d.id = _d.id AND d.store_id = _d.store_id AND d.courier_id IS NULL AND d.status = 'pendente'
  RETURNING * INTO _u;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('dispatched', false, 'reason', 'race_lost');
  END IF;

  INSERT INTO public.delivery_events
    (store_id, delivery_id, courier_id, kind, previous_courier_id, actor_user_id, reason_code, delivery_version)
  VALUES (_d.store_id, _u.id, _pick, 'atribuida', NULL, NULL, 'auto_dispatch', _u.version);

  INSERT INTO public.audit_logs (store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
  VALUES (_d.store_id, NULL, 'sistema', 'delivery.auto_assigned', 'deliveries', _u.id,
          jsonb_build_object('orderId', _d.order_id, 'courierId', _pick,
                             'mode', 'automatico', 'version', _u.version));

  PERFORM private.emit_store_event(_d.store_id, 'delivery', _u.id,
    'delivery.courier_assigned', _u.version);

  RETURN jsonb_build_object('dispatched', true, 'courierId', _pick);
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('dispatched', false, 'reason', 'error', 'detail', SQLERRM);
END;
$$;
REVOKE ALL ON FUNCTION private.auto_dispatch_delivery(uuid) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.delivery_auto_dispatch_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
BEGIN
  -- Liberacao (recusa): o UPDATE da recusa roda ANTES do insert da
  -- auditoria 'delivery.declined' na mesma transacao — despachar aqui
  -- enxergaria a exclusao de quem recusou ainda nao gravada e devolveria
  -- a entrega pra mesma pessoa. Quem despacha nesse caso e o trigger da
  -- auditoria (abaixo), que roda com a exclusao ja visivel.
  IF TG_OP = 'UPDATE' AND OLD.courier_id IS NOT NULL AND NEW.courier_id IS NULL THEN
    RETURN NEW;
  END IF;
  PERFORM private.auto_dispatch_delivery(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_delivery_auto_dispatch ON public.deliveries;
CREATE TRIGGER trg_delivery_auto_dispatch
  AFTER INSERT OR UPDATE OF status, courier_id ON public.deliveries
  FOR EACH ROW
  WHEN (NEW.status = 'pendente' AND NEW.courier_id IS NULL)
  EXECUTE FUNCTION private.delivery_auto_dispatch_trigger();

-- Recusa registrada na auditoria: redispara o despacho (a exclusao de
-- quem recusou ja esta gravada neste ponto da transacao).
CREATE OR REPLACE FUNCTION private.decline_auto_dispatch_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
BEGIN
  PERFORM private.auto_dispatch_delivery(NEW.entity_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_decline_auto_dispatch ON public.audit_logs;
CREATE TRIGGER trg_decline_auto_dispatch
  AFTER INSERT ON public.audit_logs
  FOR EACH ROW
  WHEN (NEW.action = 'delivery.declined' AND NEW.entity = 'deliveries')
  EXECUTE FUNCTION private.decline_auto_dispatch_trigger();

-- Entregador ficou online: varre as pendentes da loja dele.
CREATE OR REPLACE FUNCTION private.courier_online_auto_dispatch_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE _did uuid;
BEGIN
  FOR _did IN
    SELECT d.id FROM public.deliveries d
     WHERE d.store_id = NEW.store_id AND d.status = 'pendente' AND d.courier_id IS NULL
     ORDER BY d.created_at ASC
  LOOP
    PERFORM private.auto_dispatch_delivery(_did);
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_courier_online_auto_dispatch ON public.couriers;
CREATE TRIGGER trg_courier_online_auto_dispatch
  AFTER UPDATE OF is_online ON public.couriers
  FOR EACH ROW
  WHEN (NEW.is_online AND NOT OLD.is_online)
  EXECUTE FUNCTION private.courier_online_auto_dispatch_trigger();

-- Configuracao da loja: leitura expoe a prontidao do despacho automatico.
CREATE OR REPLACE FUNCTION public.get_my_store_dispatch_settings(_store_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE _store uuid; _s public.stores; _ready boolean;
BEGIN
  _store := private.resolve_store(_store_id);
  PERFORM private.require_permission('store.view_basic', _store);
  SELECT * INTO _s FROM public.stores s WHERE s.id = _store;
  _ready := private.smart_delivery_routes_ready(_store);
  RETURN jsonb_build_object('storeId', _store,
    'dispatchMode', coalesce(_s.delivery_dispatch_mode, 'manual'),
    'smartReady', _ready,
    'provider', private.current_smart_delivery_provider(),
    'storeGeocoded', _s.latitude IS NOT NULL AND _s.longitude IS NOT NULL,
    'canManage', private.has_permission('store.manage_settings', _store));
END;
$$;

CREATE OR REPLACE FUNCTION public.set_my_store_dispatch_mode(_store_id uuid, _mode text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE _store uuid; _clean text; _previous text; _did uuid;
BEGIN
  _store := private.resolve_store(_store_id);
  PERFORM private.require_permission('store.manage_settings', _store);
  _clean := lower(btrim(coalesce(_mode, '')));
  IF _clean NOT IN ('manual', 'automatico') THEN
    RAISE EXCEPTION 'INVALID_DELIVERY_DISPATCH_MODE' USING ERRCODE = 'P0001';
  END IF;
  SELECT s.delivery_dispatch_mode INTO _previous FROM public.stores s WHERE s.id = _store;
  IF _previous IS DISTINCT FROM _clean THEN
    UPDATE public.stores s SET delivery_dispatch_mode = _clean WHERE s.id = _store;
    PERFORM private.log_config_audit(_store, 'store.delivery_dispatch_mode_updated',
      'stores', _store, ARRAY['delivery_dispatch_mode']);
  END IF;
  IF _clean = 'automatico' THEN
    -- Ligar o modo varre as pendentes atuais da loja.
    FOR _did IN
      SELECT d.id FROM public.deliveries d
       WHERE d.store_id = _store AND d.status = 'pendente' AND d.courier_id IS NULL
       ORDER BY d.created_at ASC
    LOOP
      PERFORM private.auto_dispatch_delivery(_did);
    END LOOP;
  END IF;
  RETURN public.get_my_store_dispatch_settings(_store);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_my_store_dispatch_settings(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_my_store_dispatch_mode(uuid, text) TO authenticated;
