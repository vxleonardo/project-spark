-- LOTE D (melhoria Comandiva) — ocorrencias que requerem atencao da
-- loja nos alertas operacionais (pendencia registrada no relatorio do
-- Lote B). O Lote B pos a leitura/resolucao da ocorrencia no detalhe do
-- pedido (list_store_delivery_occurrences), mas a superficie PROATIVA
-- da loja (get_my_store_operational_alerts, consumida por
-- StoreOperationalAlerts) nao enxergava delivery_occurrences com
-- requires_store_attention = true e resolved_at IS NULL: a loja so
-- descobria a ocorrencia se abrisse o pedido certo.
--
-- Esta versao mantem intactas as tres chaves existentes e adiciona a
-- quarta, attention_occurrences, no mesmo envelope e com a mesma
-- guarda (orders.view_queue — mesmo conjunto de papeis de
-- couriers.view, a guarda da leitura por pedido).

create or replace function public.get_my_store_operational_alerts(_store_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _store uuid;
  _unanswered jsonb;
  _no_courier jsonb;
  _returns jsonb;
  _occurrences jsonb;
begin
  _store := private.resolve_store(_store_id);
  perform private.require_permission('orders.view_queue', _store);

  select coalesce(jsonb_agg(jsonb_build_object('entity_id', o.id, 'order_number', o.order_number, 'store_id', _store) order by o.created_at), '[]'::jsonb)
    into _unanswered
    from public.orders o
   where o.store_id = _store
     and private.order_payment_operational_ready(o.payment_method_kind, o.payment_status)
     and o.status = 'aguardando_confirmacao'
     and o.created_at < now() - interval '60 seconds';

  select coalesce(jsonb_agg(jsonb_build_object('entity_id', o.id, 'order_number', o.order_number, 'store_id', _store) order by o.ready_at), '[]'::jsonb)
    into _no_courier
    from public.orders o
    left join public.deliveries d on d.store_id = o.store_id and d.order_id = o.id
   where o.store_id = _store
     and o.status = 'aguardando_entregador'
     and coalesce(o.ready_at, o.updated_at) < now() - interval '5 minutes'
     and (d.id is null or d.courier_id is null);

  select coalesce(jsonb_agg(jsonb_build_object('entity_id', o.id, 'order_number', o.order_number, 'store_id', _store, 'returned_at', d.returned_to_store_at, 'reason_code', d.return_reason_code) order by d.returned_to_store_at), '[]'::jsonb)
    into _returns
    from public.orders o
    join public.deliveries d on d.store_id = o.store_id and d.order_id = o.id
   where o.store_id = _store
     and o.status = 'saiu_para_entrega'
     and d.status = 'devolvida_loja';

  select coalesce(jsonb_agg(jsonb_build_object(
           'entity_id', x.id,
           'occurrence_id', x.id,
           'order_id', d.order_id,
           'order_number', o.order_number,
           'delivery_id', x.delivery_id,
           'store_id', _store,
           'code', x.code,
           'note', x.note,
           'courier_name', (select c.full_name from public.couriers c
                             where c.id = x.courier_id and c.store_id = _store),
           'created_at', x.created_at) order by x.created_at), '[]'::jsonb)
    into _occurrences
    from public.delivery_occurrences x
    join public.deliveries d on d.store_id = x.store_id and d.id = x.delivery_id
    join public.orders o on o.store_id = x.store_id and o.id = d.order_id
   where x.store_id = _store
     and x.requires_store_attention
     and x.resolved_at is null;

  return jsonb_build_object('unanswered_orders', _unanswered, 'no_courier_alerts', _no_courier,
                            'returned_delivery_alerts', _returns, 'attention_occurrences', _occurrences);
end;
$function$;
