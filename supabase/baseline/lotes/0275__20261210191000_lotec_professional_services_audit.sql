-- LOTE C (melhoria Comandiva) — AD-3: servicos profissionais mudavam preco e
-- status SEM auditoria central. admin_update_professional_service nao gravava
-- trilha nenhuma; admin_update_professional_service_order_status gravava so
-- a linha fina do log_config_audit (sem ator de plataforma, sem before/after
-- de status). Contraste: suspender loja, suporte, excecoes e add-ons todos
-- gravam em public.audit_logs com ator e contexto.
-- Correcao: corpos vigentes (lote 0264, guarda private.is_platform_admin)
-- preservados; as duas RPCs de escrita passam a gravar TAMBEM em
-- public.audit_logs com actor_kind='admin' e before/after no contexto:
--  * preco/ativo do servico: platform.professional_service_updated
--    (store_id null — servico e da plataforma; a coluna aceita null);
--  * status do pedido de servico: platform.professional_service_order_status_changed
--    (store_id da loja dona do pedido, fromStatus/toStatus).
-- A chamada existente a private.log_config_audit e mantida (compatibilidade
-- com quem ja le aquela trilha).

create or replace function public.admin_update_professional_service(_service_id uuid, _price_cents integer, _is_active boolean default true)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $$
declare
  _before public.professional_services;
  _row public.professional_services;
begin
  if not private.is_platform_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  if _price_cents is null or _price_cents<=0 then raise exception 'INVALID_PRICE'; end if;
  select * into _before from public.professional_services where id=_service_id for update;
  if not found then raise exception 'SERVICE_NOT_FOUND'; end if;
  update public.professional_services set price_cents=_price_cents,is_active=coalesce(_is_active,true),updated_at=now() where id=_service_id returning * into _row;
  insert into public.audit_logs(store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
  values (null, auth.uid(), 'admin', 'platform.professional_service_updated', 'professional_services', _row.id,
    jsonb_build_object(
      'serviceCode', _row.code,
      'before', jsonb_build_object('priceCents', _before.price_cents, 'isActive', _before.is_active),
      'after', jsonb_build_object('priceCents', _row.price_cents, 'isActive', _row.is_active)
    ));
  return to_jsonb(_row);
end;
$$;

create or replace function public.admin_update_professional_service_order_status(_order_id uuid, _status text)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $$
declare
  _row public.professional_service_orders;
  _from_status text;
begin
  if not private.is_platform_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  if _status not in ('in_progress','delivered','cancelled','refunded') then raise exception 'INVALID_STATUS'; end if;
  select * into _row from public.professional_service_orders where id=_order_id for update;
  if not found then raise exception 'SERVICE_ORDER_NOT_FOUND'; end if;
  _from_status := _row.status;
  if _status='in_progress' and _row.status<>'paid' then raise exception 'SERVICE_ORDER_MUST_BE_PAID'; end if;
  if _status='delivered' and _row.status<>'in_progress' then raise exception 'SERVICE_ORDER_MUST_BE_IN_PROGRESS'; end if;
  if _status='cancelled' and _row.status not in ('requested','awaiting_payment') then raise exception 'SERVICE_ORDER_CANNOT_BE_CANCELLED'; end if;
  if _status='refunded' and _row.status not in ('paid','in_progress','delivered') then raise exception 'SERVICE_ORDER_CANNOT_BE_REFUNDED'; end if;
  update public.professional_service_orders set
    status=_status,
    in_progress_at=case when _status='in_progress' then coalesce(in_progress_at,now()) else in_progress_at end,
    delivered_at=case when _status='delivered' then coalesce(delivered_at,now()) else delivered_at end,
    cancelled_at=case when _status='cancelled' then coalesce(cancelled_at,now()) else cancelled_at end,
    updated_at=now()
  where id=_order_id returning * into _row;
  perform private.log_config_audit(_row.store_id,'professional_service.status_changed','professional_service_orders',_row.id,array['status']);
  insert into public.audit_logs(store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
  values (_row.store_id, auth.uid(), 'admin', 'platform.professional_service_order_status_changed', 'professional_service_orders', _row.id,
    jsonb_build_object(
      'serviceId', _row.service_id,
      'fromStatus', _from_status,
      'toStatus', _row.status,
      'priceCents', _row.price_cents,
      'currency', _row.currency
    ));
  return to_jsonb(_row);
end;
$$;
