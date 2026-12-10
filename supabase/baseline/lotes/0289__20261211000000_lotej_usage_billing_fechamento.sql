-- LOTE J (melhoria Comandiva) — billing por uso, passo 4: fechamento do
-- ciclo mensal. Fechar um mes congela a apuracao de cada loja num
-- registro de cobranca (private.usage_billing_charges, lote 0288) com
-- snapshot de franquia/preco/contagens — o mesmo desenho de "intencao"
-- das intencoes de estorno do Lote C:
--
-- * valor > 0  -> status 'pendente', metadata.execution =
--   'pending_provider_secret': a cobranca de fato (invoice na Stripe
--   contra o customer da loja, quando existir) so executa quando os
--   segredos STRIPE_* forem plugados (Lote F5 deixou o mapa). NADA e
--   simulado como cobrado.
-- * valor = 0  -> status 'sem_cobranca': o registro existe para provar
--   que o ciclo foi apurado (loja dentro da franquia ou modelo
--   desligado), sem nada a executar.
-- * Idempotencia dura: UNIQUE (store_id, competence_month) +
--   idempotency_key — fechar de novo devolve o registro existente.
-- * So fecha mes encerrado (competencia anterior ao mes corrente);
--   mes corrente/futuro -> MONTH_NOT_FINISHED.
-- * Cada fechamento novo grava auditoria
--   platform.usage_billing_cycle_closed com os numeros congelados.

create or replace function private.usage_billing_close_cycle(
  _store_id uuid,
  _month date,
  _actor_user_id uuid,
  _actor_kind text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $$
declare
  _m date := date_trunc('month', _month)::date;
  _cfg private.usage_billing_config;
  _gross integer := 0;
  _rev integer := 0;
  _net integer := 0;
  _billable integer := 0;
  _amount integer := 0;
  _customer text;
  _charge private.usage_billing_charges;
  _created boolean := false;
begin
  select * into _cfg from private.usage_billing_config where id = 1;

  select coalesce(sum(e.delta) filter (where e.kind = 'concluido'), 0),
         coalesce(-sum(e.delta) filter (where e.kind = 'estorno'), 0)
    into _gross, _rev
    from private.usage_billing_events e
   where e.store_id = _store_id and e.competence_month = _m;

  _net := _gross - _rev;
  if _cfg.enabled then
    _billable := greatest(_net - _cfg.free_orders_per_month, 0);
    _amount := _billable * _cfg.price_per_order_cents;
  end if;

  select c.stripe_customer_id into _customer
    from private.stripe_billing_customers c
   where c.store_id = _store_id;

  insert into private.usage_billing_charges(
    store_id, competence_month, completed_orders, reversals,
    free_allowance, billable_orders, price_per_order_cents, amount_cents,
    currency, provider, provider_customer_id, status, idempotency_key,
    requested_by, metadata
  ) values (
    _store_id, _m, _net, _rev,
    _cfg.free_orders_per_month, _billable, _cfg.price_per_order_cents, _amount,
    _cfg.currency, 'stripe', _customer,
    case when _amount > 0 then 'pendente' else 'sem_cobranca' end,
    'usage-billing:' || _store_id::text || ':' || to_char(_m, 'YYYY-MM'),
    _actor_user_id,
    jsonb_build_object(
      'execution', case when _amount > 0 then 'pending_provider_secret' else 'not_applicable' end,
      'modelEnabled', _cfg.enabled,
      'closedBy', coalesce(_actor_kind, 'sistema')
    )
  )
  on conflict (store_id, competence_month) do nothing
  returning * into _charge;

  if _charge.id is not null then
    _created := true;
  else
    select * into _charge from private.usage_billing_charges
     where store_id = _store_id and competence_month = _m;
  end if;

  if _created then
    insert into public.audit_logs(store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
    values (_store_id, _actor_user_id, coalesce(_actor_kind, 'sistema'),
      'platform.usage_billing_cycle_closed', 'usage_billing_charges', _charge.id,
      jsonb_build_object(
        'month', _m,
        'completedOrders', _charge.completed_orders,
        'reversals', _charge.reversals,
        'freeAllowance', _charge.free_allowance,
        'billableOrders', _charge.billable_orders,
        'pricePerOrderCents', _charge.price_per_order_cents,
        'amountCents', _charge.amount_cents,
        'currency', _charge.currency,
        'status', _charge.status,
        'execution', _charge.metadata ->> 'execution'
      ));
  end if;

  return jsonb_build_object(
    'created', _created,
    'chargeId', _charge.id,
    'storeId', _charge.store_id,
    'month', _charge.competence_month,
    'status', _charge.status,
    'completedOrders', _charge.completed_orders,
    'reversals', _charge.reversals,
    'billableOrders', _charge.billable_orders,
    'amountCents', _charge.amount_cents,
    'currency', _charge.currency,
    'execution', _charge.metadata ->> 'execution'
  );
end;
$$;

revoke all on function private.usage_billing_close_cycle(uuid, date, uuid, text) from public, anon, authenticated;
grant execute on function private.usage_billing_close_cycle(uuid, date, uuid, text) to service_role;

-- ---------------------------------------------------------------------------
-- Fechamento pelo admin: uma loja (_store_id) ou todas (null).
-- ---------------------------------------------------------------------------
create or replace function public.admin_close_usage_billing_cycle(_month date, _store_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $$
declare
  _uid uuid := auth.uid();
  _m date := date_trunc('month', coalesce(_month, (now() - interval '1 month')::date))::date;
  _sid uuid;
  _r jsonb;
  _items jsonb := '[]'::jsonb;
  _created integer := 0;
  _total integer := 0;
begin
  if not private.has_permission('platform.billing.manage'::public.app_permission, null) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if _m >= date_trunc('month', now())::date then
    raise exception 'MONTH_NOT_FINISHED' using errcode = 'P0001';
  end if;

  if _store_id is not null then
    if not exists (select 1 from public.stores s where s.id = _store_id) then
      raise exception 'NOT_FOUND' using errcode = 'P0001';
    end if;
    _r := private.usage_billing_close_cycle(_store_id, _m, _uid, 'admin');
    _items := jsonb_build_array(_r);
    _created := case when (_r ->> 'created')::boolean then 1 else 0 end;
    _total := (_r ->> 'amountCents')::integer;
  else
    for _sid in select s.id from public.stores s order by s.created_at loop
      _r := private.usage_billing_close_cycle(_sid, _m, _uid, 'admin');
      _items := _items || jsonb_build_array(_r);
      if (_r ->> 'created')::boolean then _created := _created + 1; end if;
      _total := _total + (_r ->> 'amountCents')::integer;
    end loop;
  end if;

  return jsonb_build_object(
    'month', _m,
    'storesClosed', jsonb_array_length(_items),
    'chargesCreated', _created,
    'totalAmountCents', _total,
    'items', _items
  );
end;
$$;

revoke all on function public.admin_close_usage_billing_cycle(date, uuid) from public, anon;
grant execute on function public.admin_close_usage_billing_cycle(date, uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Fechamento por job (service_role): mesmo nucleo, ator 'sistema'.
-- Nenhum cron e criado neste lote — a RPC fica pronta para o job
-- mensal plugar quando a operacao quiser (padrao das backend_*).
-- ---------------------------------------------------------------------------
create or replace function public.backend_close_usage_billing_cycles(_month date)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $$
declare
  _m date := date_trunc('month', coalesce(_month, (now() - interval '1 month')::date))::date;
  _sid uuid;
  _r jsonb;
  _created integer := 0;
  _count integer := 0;
  _total integer := 0;
begin
  if _m >= date_trunc('month', now())::date then
    raise exception 'MONTH_NOT_FINISHED' using errcode = 'P0001';
  end if;

  for _sid in select s.id from public.stores s order by s.created_at loop
    _r := private.usage_billing_close_cycle(_sid, _m, null, 'sistema');
    _count := _count + 1;
    if (_r ->> 'created')::boolean then _created := _created + 1; end if;
    _total := _total + (_r ->> 'amountCents')::integer;
  end loop;

  return jsonb_build_object(
    'month', _m,
    'storesClosed', _count,
    'chargesCreated', _created,
    'totalAmountCents', _total
  );
end;
$$;

revoke all on function public.backend_close_usage_billing_cycles(date) from public, anon, authenticated;
grant execute on function public.backend_close_usage_billing_cycles(date) to service_role;
