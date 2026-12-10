-- LOTE J (melhoria Comandiva) — billing por uso, passo 3: medicao e
-- apuracao. REGRA DE CONTAGEM (decisao D-095):
--
-- * "Pedido concluido" = o pedido TRANSICIONA para 'entregue' (entrega)
--   ou 'retirado' (retirada) vindo de qualquer outro estado — o mesmo
--   predicado que o produto ja usa para o evento 'pedido_concluido'
--   (lote 0097, automacoes de WhatsApp). Pedido cancelado/recusado antes
--   de concluir NUNCA conta.
-- * A contagem e um LEDGER append-only (private.usage_billing_events),
--   nao uma soma do status atual: a transicao grava +1 (kind='concluido',
--   UNIQUE por pedido/tipo — reenvio, replay ou re-transicao nao
--   duplicam) e um cancelamento/recusa POSTERIOR de um pedido ja contado
--   grava -1 (kind='estorno').
-- * Competencia = mes civil do EVENTO no fuso da loja (stores.timezone).
--   O estorno cai na competencia do mes em que ele acontece: se o ciclo
--   do mes da conclusao ja fechou, o desconto aparece na apuracao do mes
--   do estorno. Ciclo fechado e imutavel por construcao (nenhum evento
--   novo cai em competencia passada).
-- * A medicao roda sempre; a COBRANCA so existe se o modelo estiver
--   ligado (config.enabled): desligado, excedente e valor estimado sao 0.
-- * A apuracao ao vivo usa a configuracao vigente; o fechamento do ciclo
--   (lote 0289) congela franquia/preco/contagens num snapshot.

-- ---------------------------------------------------------------------------
-- Ledger de eventos de uso.
-- ---------------------------------------------------------------------------
create table if not exists private.usage_billing_events (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  kind text not null check (kind in ('concluido', 'estorno')),
  delta smallint not null check (delta in (1, -1)),
  competence_month date not null,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint usage_billing_events_order_kind_uidx unique (order_id, kind)
);

create index if not exists usage_billing_events_store_month_idx
  on private.usage_billing_events(store_id, competence_month);

revoke all on private.usage_billing_events from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Registro do fechamento de ciclo (a cobranca nasce aqui; a tabela vive
-- neste lote porque a apuracao le o snapshot — o fechamento em si e o
-- lote 0289). Mesmo desenho das intencoes de estorno do Lote C: fila
-- privada, idempotencia dura, execucao na Stripe marcada como pendente
-- de segredo, nunca simulada.
-- ---------------------------------------------------------------------------
create table if not exists private.usage_billing_charges (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  competence_month date not null,
  completed_orders integer not null,
  reversals integer not null default 0,
  free_allowance integer not null,
  billable_orders integer not null,
  price_per_order_cents integer not null,
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'BRL',
  provider text not null default 'stripe',
  provider_customer_id text,
  status text not null default 'pendente'
    check (status in ('pendente', 'sem_cobranca', 'executando', 'executado', 'falhou', 'cancelado')),
  idempotency_key text not null unique,
  requested_by uuid references auth.users(id) on delete set null,
  executed_at timestamptz,
  provider_invoice_id text,
  last_error jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint usage_billing_charges_store_month_uidx unique (store_id, competence_month)
);

create index if not exists usage_billing_charges_status_created_idx
  on private.usage_billing_charges(status, created_at);

revoke all on private.usage_billing_charges from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Gatilho de medicao: unico ponto de captura — toda transicao de status
-- de pedido passa por aqui, venha de RPC da loja, do entregador ou de
-- canal externo (iFood). Sem excecao engolida: a insercao e simples e
-- FK-segura (loja/pedido sao os da propria linha) e o conflito de
-- duplicidade e resolvido por ON CONFLICT DO NOTHING.
-- ---------------------------------------------------------------------------
create or replace function private.usage_billing_track_order()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $$
declare
  _tz text;
  _month date;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  select s.timezone into _tz from public.stores s where s.id = new.store_id;
  _month := date_trunc('month', (now() at time zone coalesce(nullif(_tz, ''), 'America/Sao_Paulo')))::date;

  if new.status in ('entregue'::public.order_status, 'retirado'::public.order_status)
     and old.status not in ('entregue'::public.order_status, 'retirado'::public.order_status) then
    insert into private.usage_billing_events(store_id, order_id, kind, delta, competence_month)
    values (new.store_id, new.id, 'concluido', 1, _month)
    on conflict (order_id, kind) do nothing;
  elsif new.status in ('cancelado'::public.order_status, 'recusado'::public.order_status)
        and old.status in ('entregue'::public.order_status, 'retirado'::public.order_status)
        and exists (select 1 from private.usage_billing_events e
                     where e.order_id = new.id and e.kind = 'concluido') then
    insert into private.usage_billing_events(store_id, order_id, kind, delta, competence_month)
    values (new.store_id, new.id, 'estorno', -1, _month)
    on conflict (order_id, kind) do nothing;
  end if;

  return new;
end;
$$;

revoke all on function private.usage_billing_track_order() from public, anon, authenticated;

drop trigger if exists trg_usage_billing_track_order on public.orders;
create trigger trg_usage_billing_track_order
  after update of status on public.orders
  for each row execute function private.usage_billing_track_order();

-- ---------------------------------------------------------------------------
-- Apuracao de uma loja num mes (helper interno). Ciclo fechado responde
-- pelo snapshot congelado; ciclo aberto calcula do ledger com a
-- configuracao vigente.
-- ---------------------------------------------------------------------------
create or replace function private.usage_billing_summary(_store_id uuid, _month date)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'private', 'pg_temp'
as $$
declare
  _m date := date_trunc('month', _month)::date;
  _cfg private.usage_billing_config;
  _charge private.usage_billing_charges;
  _gross integer := 0;
  _rev integer := 0;
  _net integer := 0;
  _billable integer := 0;
  _amount integer := 0;
begin
  select * into _cfg from private.usage_billing_config where id = 1;
  select * into _charge from private.usage_billing_charges
   where store_id = _store_id and competence_month = _m;

  if _charge.id is not null then
    return jsonb_build_object(
      'storeId', _store_id,
      'month', _m,
      'completedOrders', _charge.completed_orders,
      'completedGross', _charge.completed_orders + _charge.reversals,
      'reversals', _charge.reversals,
      'freeAllowance', _charge.free_allowance,
      'billableOrders', _charge.billable_orders,
      'pricePerOrderCents', _charge.price_per_order_cents,
      'estimatedAmountCents', _charge.amount_cents,
      'currency', _charge.currency,
      'modelEnabled', _cfg.enabled,
      'cycleStatus', 'fechado',
      'charge', jsonb_build_object(
        'id', _charge.id,
        'status', _charge.status,
        'amountCents', _charge.amount_cents,
        'execution', coalesce(_charge.metadata ->> 'execution', 'pending_provider_secret'),
        'createdAt', _charge.created_at
      )
    );
  end if;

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

  return jsonb_build_object(
    'storeId', _store_id,
    'month', _m,
    'completedOrders', _net,
    'completedGross', _gross,
    'reversals', _rev,
    'freeAllowance', _cfg.free_orders_per_month,
    'billableOrders', _billable,
    'pricePerOrderCents', _cfg.price_per_order_cents,
    'estimatedAmountCents', _amount,
    'currency', _cfg.currency,
    'modelEnabled', _cfg.enabled,
    'cycleStatus', 'aberto',
    'charge', null
  );
end;
$$;

revoke all on function private.usage_billing_summary(uuid, date) from public, anon, authenticated;
grant execute on function private.usage_billing_summary(uuid, date) to service_role;

-- ---------------------------------------------------------------------------
-- Loja ve o proprio uso (superficie "Uso do mes" em Conta e plano).
-- Guarda: subscription.view (proprietario) — a mesma audiencia da tela.
-- ---------------------------------------------------------------------------
create or replace function public.get_my_store_usage_billing(_store_id uuid, _month date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'private', 'pg_temp'
as $$
declare
  _store uuid;
  _tz text;
  _m date;
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED' using errcode = 'P0001'; end if;
  _store := private.resolve_store(_store_id);
  perform private.require_permission('subscription.view'::public.app_permission, _store);
  select s.timezone into _tz from public.stores s where s.id = _store;
  _m := coalesce(date_trunc('month', _month)::date,
                 date_trunc('month', (now() at time zone coalesce(nullif(_tz, ''), 'America/Sao_Paulo')))::date);
  return private.usage_billing_summary(_store, _m);
end;
$$;

revoke all on function public.get_my_store_usage_billing(uuid, date) from public, anon;
grant execute on function public.get_my_store_usage_billing(uuid, date) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Admin acompanha a apuracao de todas as lojas num mes.
-- ---------------------------------------------------------------------------
create or replace function public.admin_list_usage_billing(_month date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'private', 'pg_temp'
as $$
declare
  _m date := coalesce(date_trunc('month', _month)::date, date_trunc('month', now())::date);
  _cfg private.usage_billing_config;
  _items jsonb;
  _totals jsonb;
begin
  if not private.has_permission('platform.billing.view'::public.app_permission, null) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  select * into _cfg from private.usage_billing_config where id = 1;

  select coalesce(jsonb_agg(x.obj order by x.store_name), '[]'::jsonb)
    into _items
    from (
      select s.name as store_name,
             jsonb_build_object(
               'storeId', s.id,
               'storeName', s.name,
               'storeSlug', s.slug,
               'storeStatus', s.status::text
             ) || private.usage_billing_summary(s.id, _m) as obj
        from public.stores s
       order by s.name
       limit 500
    ) x;

  select jsonb_build_object(
           'completedOrders', coalesce(sum((i ->> 'completedOrders')::integer), 0),
           'billableOrders', coalesce(sum((i ->> 'billableOrders')::integer), 0),
           'estimatedAmountCents', coalesce(sum((i ->> 'estimatedAmountCents')::integer), 0),
           'closedCycles', coalesce(sum(case when i ->> 'cycleStatus' = 'fechado' then 1 else 0 end), 0),
           'stores', count(*)
         )
    into _totals
    from jsonb_array_elements(_items) i;

  return jsonb_build_object(
    'month', _m,
    'config', private.usage_billing_config_json(_cfg),
    'items', _items,
    'totals', _totals
  );
end;
$$;

revoke all on function public.admin_list_usage_billing(date) from public, anon;
grant execute on function public.admin_list_usage_billing(date) to authenticated, service_role;
