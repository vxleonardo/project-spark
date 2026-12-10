-- LOTE A (melhoria Comandiva) — AD-1: corrige as 4 RPCs de /admin/servicos.
-- Causa: as guardas chamavam public.is_platform_admin(), funcao inexistente
-- (so existe private.is_platform_admin) -> erro 42883 em 100% das chamadas.
-- Correcao: CREATE OR REPLACE identico ao corpo vigente, trocando apenas a
-- guarda para private.is_platform_admin() — o padrao predominante das outras
-- RPCs de admin (ex.: admin_get_billing_provider_readiness). Grants atuais
-- (authenticated + service_role) sao preservados pelo OR REPLACE.

CREATE OR REPLACE FUNCTION public.admin_list_professional_services()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
begin
  if not private.is_platform_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(s) order by s.sort_order,s.name) from public.professional_services s),'[]'::jsonb);
end;$function$;

CREATE OR REPLACE FUNCTION public.admin_list_professional_service_orders(_status text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
begin
  if not private.is_platform_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
    'id',o.id,'store_id',o.store_id,'store_name',st.name,'service_id',o.service_id,'service_code',s.code,'service_name',s.name,
    'status',o.status,'price_cents',o.price_cents,'currency',o.currency,'notes',o.notes,
    'requested_at',o.requested_at,'paid_at',o.paid_at,'in_progress_at',o.in_progress_at,'delivered_at',o.delivered_at,'cancelled_at',o.cancelled_at
  ) order by case o.status when 'paid' then 0 when 'in_progress' then 1 when 'awaiting_payment' then 2 else 3 end,o.requested_at desc)
  from public.professional_service_orders o
  join public.professional_services s on s.id=o.service_id
  join public.stores st on st.id=o.store_id
  where _status is null or o.status=_status),'[]'::jsonb);
end;$function$;

CREATE OR REPLACE FUNCTION public.admin_update_professional_service(_service_id uuid, _price_cents integer, _is_active boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare _row public.professional_services;
begin
  if not private.is_platform_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  if _price_cents is null or _price_cents<=0 then raise exception 'INVALID_PRICE'; end if;
  update public.professional_services set price_cents=_price_cents,is_active=coalesce(_is_active,true),updated_at=now() where id=_service_id returning * into _row;
  if not found then raise exception 'SERVICE_NOT_FOUND'; end if;
  return to_jsonb(_row);
end;$function$;

CREATE OR REPLACE FUNCTION public.admin_update_professional_service_order_status(_order_id uuid, _status text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare _row public.professional_service_orders;
begin
  if not private.is_platform_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  if _status not in ('in_progress','delivered','cancelled','refunded') then raise exception 'INVALID_STATUS'; end if;
  select * into _row from public.professional_service_orders where id=_order_id for update;
  if not found then raise exception 'SERVICE_ORDER_NOT_FOUND'; end if;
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
  return to_jsonb(_row);
end;$function$;
