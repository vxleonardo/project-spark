-- LOTE C (melhoria Comandiva) — LJ-6: cancelamento pos-devolucao nao estornava
-- pedido pago online. A RPC cancel_returned_delivery mudava status/historico
-- e emitia evento sem tocar em pagamento, e a Edge comandiva-stripe nao tem
-- acao de refund: cliente pagava, a entrega voltava, a loja cancelava e o
-- dinheiro nao voltava por nenhum fluxo do sistema.
-- Correcao (semantica interna completa; a execucao real na Stripe depende do
-- segredo STRIPE_* — Lote F): nasce a fila privada de intencoes de estorno
-- (private.order_refund_intents), com idempotencia dura (chave unica +
-- unico por pedido/origem). O cancelamento pos-devolucao, quando o pedido
-- foi pago online (payment_provider='stripe' e payment_status pago/parcial),
-- registra a intencao do valor ainda reembolsavel na MESMA transacao, com
-- auditoria propria (payment.refund_intent_created). O webhook
-- charge.refunded (backend_record_stripe_order_refund) continua sendo quem
-- confirma o estorno de fato e posta no ledger — a intencao e o registro
-- executavel que faltava entre o cancelamento e a confirmacao.

create table if not exists private.order_refund_intents (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null default 'stripe',
  provider_payment_id text,
  provider_account_id text,
  source text not null check (source in ('cancel_after_return')),
  reason_code text,
  status text not null default 'pendente' check (status in ('pendente','executando','executado','falhou','cancelado')),
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'BRL',
  idempotency_key text not null unique,
  requested_by uuid references auth.users(id) on delete set null,
  executed_at timestamptz,
  provider_refund_id text,
  last_error jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists order_refund_intents_order_source_uidx
  on private.order_refund_intents(order_id, source);
create index if not exists order_refund_intents_status_created_idx
  on private.order_refund_intents(status, created_at);
create index if not exists order_refund_intents_store_idx
  on private.order_refund_intents(store_id, created_at desc);

revoke all on private.order_refund_intents from public, anon, authenticated;

create or replace function private.register_order_refund_intent(
  _store_id uuid,
  _order_id uuid,
  _source text,
  _reason_code text,
  _actor_user_id uuid,
  _actor_kind text
) returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog','public','private'
as $$
declare
  _o public.orders;
  _pi private.stripe_order_payment_intents;
  _has_pi boolean := false;
  _amount integer;
  _key text;
  _intent private.order_refund_intents;
  _created boolean := false;
begin
  select * into _o from public.orders o where o.id = _order_id and o.store_id = _store_id;
  if not found then
    return jsonb_build_object('applicable', false, 'reason', 'order_not_found');
  end if;

  if coalesce(_o.payment_provider, '') <> 'stripe'
     or coalesce(_o.payment_status, '') not in ('paid', 'partially_refunded') then
    return jsonb_build_object('applicable', false, 'reason', 'not_paid_online',
      'paymentProvider', _o.payment_provider, 'paymentStatus', _o.payment_status);
  end if;

  select * into _pi from private.stripe_order_payment_intents
   where order_id = _o.id
   order by created_at desc
   limit 1;
  _has_pi := found;

  if _has_pi then
    _amount := greatest(coalesce(_pi.amount_cents, 0) - coalesce(_pi.refunded_amount_cents, 0), 0);
  else
    _amount := greatest(round(coalesce(_o.total_amount, 0) * 100)::integer - coalesce(_o.refunded_amount_cents, 0), 0);
  end if;

  if _amount <= 0 then
    return jsonb_build_object('applicable', false, 'reason', 'nothing_to_refund');
  end if;

  _key := 'refund-intent:' || _source || ':' || _order_id::text;

  insert into private.order_refund_intents(
    store_id, order_id, provider, provider_payment_id, provider_account_id,
    source, reason_code, amount_cents, currency, idempotency_key, requested_by, metadata
  ) values (
    _store_id, _order_id, 'stripe',
    case when _has_pi then _pi.stripe_payment_intent_id else null end,
    case when _has_pi then _pi.stripe_account_id else null end,
    _source, _reason_code, _amount,
    coalesce(case when _has_pi then _pi.currency else null end, 'BRL'),
    _key, _actor_user_id,
    jsonb_build_object(
      'orderPaymentStatus', _o.payment_status,
      'orderRefundedAmountCents', coalesce(_o.refunded_amount_cents, 0),
      'execution', 'pending_provider_secret'
    )
  )
  on conflict (idempotency_key) do nothing
  returning * into _intent;

  if _intent.id is not null then
    _created := true;
  else
    select * into _intent from private.order_refund_intents where idempotency_key = _key;
  end if;

  if _created then
    insert into public.audit_logs(store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
    values (_store_id, _actor_user_id, coalesce(_actor_kind, 'sistema'),
      'payment.refund_intent_created', 'orders', _order_id,
      jsonb_build_object(
        'refundIntentId', _intent.id,
        'source', _source,
        'reasonCode', _reason_code,
        'amountCents', _intent.amount_cents,
        'currency', _intent.currency,
        'providerPaymentId', _intent.provider_payment_id,
        'execution', 'pending_provider_secret'
      ));
  end if;

  return jsonb_build_object(
    'applicable', true,
    'created', _created,
    'refundIntentId', _intent.id,
    'status', _intent.status,
    'amountCents', _intent.amount_cents,
    'currency', _intent.currency
  );
end;
$$;

revoke all on function private.register_order_refund_intent(uuid, uuid, text, text, uuid, text) from public, anon, authenticated;
grant execute on function private.register_order_refund_intent(uuid, uuid, text, text, uuid, text) to service_role;

-- cancel_returned_delivery: corpo vigente (lote 0175) + gancho de estorno.
-- Unicas mudancas: declara _refund, registra a intencao apos as atualizacoes
-- de pedido/entrega, e expoe o resultado no contexto da auditoria existente
-- e no payload de retorno (chaves aditivas — chamadores atuais nao quebram).
create or replace function public.cancel_returned_delivery(
  _store_id uuid,
  _order_id uuid,
  _expected_order_version integer,
  _expected_delivery_version integer,
  _reason_code text,
  _internal_note text default null,
  _customer_message text default null
) returns jsonb
language plpgsql
security definer
set search_path to 'public','private','pg_temp'
as $$
declare
  _uid uuid:=auth.uid(); _store uuid; _o public.orders; _d public.deliveries;
  _ou public.orders; _du public.deliveries; _reason public.order_transition_reasons;
  _note text; _message text; _refund jsonb;
begin
  if _uid is null then raise exception 'UNAUTHENTICATED' using errcode='P0001'; end if;
  _store:=private.resolve_store(_store_id);
  perform private.require_permission('orders.cancel',_store);
  select * into _o from public.orders o where o.id=_order_id and o.store_id=_store for update;
  select * into _d from public.deliveries d where d.order_id=_order_id and d.store_id=_store for update;
  if _o.id is null or _d.id is null then raise exception 'NOT_FOUND' using errcode='P0001'; end if;
  if _o.version is distinct from _expected_order_version or _d.version is distinct from _expected_delivery_version then raise exception 'VERSION_CONFLICT' using errcode='P0001'; end if;
  if _o.status<>'saiu_para_entrega' or _d.status<>'devolvida_loja' then raise exception 'INVALID_TRANSITION' using errcode='P0001'; end if;
  if _reason_code is null then raise exception 'REASON_REQUIRED' using errcode='P0001'; end if;
  select * into _reason from public.order_transition_reasons r where r.code=_reason_code and r.is_active and r.applies_cancel;
  if not found then raise exception 'INVALID_REASON' using errcode='P0001'; end if;
  _note:=nullif(btrim(coalesce(_internal_note,'')),'');
  if _note is not null and length(_note)>500 then raise exception 'INVALID_INTERNAL_NOTE' using errcode='P0001'; end if;
  _message:=nullif(btrim(coalesce(_customer_message,'')),'');
  if _message is null then _message:=_reason.public_message; end if;
  if _message is not null and (length(_message)>160 or _message~'[<>]') then raise exception 'INVALID_PUBLIC_MESSAGE' using errcode='P0001'; end if;

  update public.orders o set status='cancelado',version=o.version+1,updated_at=now(),finished_at=now(),reason_code=_reason_code,
    internal_note=coalesce(_note,o.internal_note),customer_visible_message=_message,cancellation_reason=_reason_code
    where o.id=_order_id and o.store_id=_store and o.version=_expected_order_version returning * into _ou;
  update public.deliveries d set status='cancelada',cancelled_at=now(),reason_code=_reason_code,version=d.version+1,updated_at=now()
    where d.id=_d.id and d.store_id=_store and d.version=_expected_delivery_version returning * into _du;
  if _ou.id is null or _du.id is null then raise exception 'VERSION_CONFLICT' using errcode='P0001'; end if;
  update public.delivery_occurrences x set resolved_at=coalesce(x.resolved_at,now()),resolved_by_user_id=coalesce(x.resolved_by_user_id,_uid),
    resolution_note=coalesce(x.resolution_note,'Pedido cancelado após devolução à loja.'),version=x.version+case when x.resolved_at is null then 1 else 0 end,updated_at=now()
    where x.store_id=_store and x.delivery_id=_d.id and x.resolved_at is null;

  -- LJ-6: pedido pago online cancelado apos devolucao gera a intencao de
  -- estorno do valor ainda reembolsavel, na mesma transacao, idempotente.
  _refund := private.register_order_refund_intent(_store, _order_id, 'cancel_after_return', _reason_code, _uid, 'loja');

  insert into public.order_status_history(store_id,order_id,from_status,to_status,actor_kind,actor_user_id,reason,action,reason_code,internal_note,customer_visible_message)
    values(_store,_order_id,'saiu_para_entrega','cancelado','loja',_uid,_reason_code,'cancel_after_return',_reason_code,_note,_message);
  insert into public.delivery_events(store_id,delivery_id,courier_id,kind,actor_user_id,reason_code,description,delivery_version)
    values(_store,_d.id,_d.courier_id,'cancelada',_uid,_reason_code,'Pedido cancelado após devolução à loja.',_du.version);
  insert into public.audit_logs(store_id,actor_user_id,actor_kind,action,entity,entity_id,context)
    values(_store,_uid,'loja','delivery.cancel_after_return','deliveries',_d.id,jsonb_build_object('orderId',_order_id,'reasonCode',_reason_code,'deliveryVersion',_du.version,'orderVersion',_ou.version,'refund',coalesce(_refund,'{}'::jsonb)));
  perform private.emit_store_event(_store,'order',_order_id,'order.status_changed',_ou.version);
  perform private.emit_store_event(_store,'delivery',_d.id,'delivery.cancel_after_return',_du.version);
  return jsonb_build_object('ok',true,'orderId',_order_id,'orderStatus','cancelado','orderVersion',_ou.version,'deliveryId',_d.id,'deliveryStatus','cancelada','deliveryVersion',_du.version,'refund',_refund);
end;
$$;
