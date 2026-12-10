-- LOTE J (melhoria Comandiva) — billing por uso, passo 2: configuracao
-- global do modelo (decisao do dono, 10/12/2026: estilo Goomer — gratuito
-- ate escalar, depois taxa por pedido; valores iniciais ajustados sob
-- delegacao: franquia de 50 pedidos concluidos/loja/mes e R$ 1,29 por
-- pedido excedente).
--
-- Regra permanente do dono: valor/regra NUNCA hardcoded — a configuracao
-- mora numa tabela singleton editavel pelo admin da plataforma, com
-- auditoria de mudanca (antes/depois em public.audit_logs). Os defaults
-- abaixo sao apenas o valor inicial da linha semeada.
--
-- Matriz de permissoes: corpo vigente (lote 0031) + a linha nova
-- platform.billing.manage -> admin_plataforma (lote 0286).

create or replace function private.permission_roles(_permission app_permission)
 returns app_role[]
 language sql
 immutable
 set search_path to 'public', 'pg_temp'
as $function$
  SELECT CASE _permission
    WHEN 'store.view_basic'              THEN ARRAY['proprietario','gerente','atendente','cozinha']::public.app_role[]
    WHEN 'store.update_profile'          THEN ARRAY['proprietario']::public.app_role[]
    WHEN 'store.manage_settings'         THEN ARRAY['proprietario','gerente']::public.app_role[]
    WHEN 'store.manage_hours'            THEN ARRAY['proprietario','gerente']::public.app_role[]
    WHEN 'store.manage_neighborhoods'    THEN ARRAY['proprietario','gerente']::public.app_role[]
    WHEN 'store.manage_payment_methods'  THEN ARRAY['proprietario','gerente']::public.app_role[]

    WHEN 'catalog.view'                  THEN ARRAY['proprietario','gerente','atendente','cozinha']::public.app_role[]
    WHEN 'catalog.create'                THEN ARRAY['proprietario','gerente']::public.app_role[]
    WHEN 'catalog.update'                THEN ARRAY['proprietario','gerente']::public.app_role[]
    WHEN 'catalog.archive'               THEN ARRAY['proprietario','gerente']::public.app_role[]

    WHEN 'orders.view_queue'             THEN ARRAY['proprietario','gerente','atendente']::public.app_role[]
    WHEN 'orders.view_customer_contact'  THEN ARRAY['proprietario','gerente','atendente']::public.app_role[]
    WHEN 'orders.view_history'           THEN ARRAY['proprietario','gerente','atendente']::public.app_role[]
    WHEN 'orders.accept'                 THEN ARRAY['proprietario','gerente','atendente']::public.app_role[]
    WHEN 'orders.reject'                 THEN ARRAY['proprietario','gerente','atendente']::public.app_role[]
    WHEN 'orders.start_preparation'      THEN ARRAY['proprietario','gerente','atendente','cozinha']::public.app_role[]
    WHEN 'orders.mark_ready'             THEN ARRAY['proprietario','gerente','atendente','cozinha']::public.app_role[]
    WHEN 'orders.complete_pickup'        THEN ARRAY['proprietario','gerente','atendente']::public.app_role[]
    WHEN 'orders.cancel'                 THEN ARRAY['proprietario','gerente']::public.app_role[]

    WHEN 'kitchen.view'                  THEN ARRAY['proprietario','gerente','cozinha']::public.app_role[]
    WHEN 'kitchen.start_preparation'     THEN ARRAY['proprietario','gerente','cozinha']::public.app_role[]
    WHEN 'kitchen.mark_ready'            THEN ARRAY['proprietario','gerente','cozinha']::public.app_role[]

    WHEN 'team.view'                     THEN ARRAY['proprietario','gerente']::public.app_role[]
    WHEN 'team.invite'                   THEN ARRAY['proprietario']::public.app_role[]
    WHEN 'team.change_role'              THEN ARRAY['proprietario']::public.app_role[]
    WHEN 'team.disable'                  THEN ARRAY['proprietario']::public.app_role[]

    WHEN 'couriers.view'                 THEN ARRAY['proprietario','gerente','atendente']::public.app_role[]
    WHEN 'couriers.create'               THEN ARRAY['proprietario','gerente']::public.app_role[]
    WHEN 'couriers.update'               THEN ARRAY['proprietario','gerente']::public.app_role[]
    WHEN 'couriers.assign'               THEN ARRAY['proprietario','gerente','atendente']::public.app_role[]
    WHEN 'couriers.reset_access'         THEN ARRAY['proprietario','gerente']::public.app_role[]

    WHEN 'courier.view_self'                THEN ARRAY['entregador']::public.app_role[]
    WHEN 'courier.view_offered_deliveries'  THEN ARRAY['entregador']::public.app_role[]
    WHEN 'courier.view_assigned_delivery'   THEN ARRAY['entregador']::public.app_role[]
    WHEN 'courier.update_delivery_status'   THEN ARRAY['entregador']::public.app_role[]
    WHEN 'courier.register_incident'        THEN ARRAY['entregador']::public.app_role[]

    WHEN 'reports.view_operational'      THEN ARRAY['proprietario','gerente']::public.app_role[]
    WHEN 'subscription.view'             THEN ARRAY['proprietario']::public.app_role[]

    WHEN 'platform.stores.view'              THEN ARRAY['admin_plataforma']::public.app_role[]
    WHEN 'platform.stores.create'            THEN ARRAY['admin_plataforma']::public.app_role[]
    WHEN 'platform.stores.update'            THEN ARRAY['admin_plataforma']::public.app_role[]
    WHEN 'platform.stores.suspend'           THEN ARRAY['admin_plataforma']::public.app_role[]
    WHEN 'platform.stores.reactivate'        THEN ARRAY['admin_plataforma']::public.app_role[]
    WHEN 'platform.plans.view'               THEN ARRAY['admin_plataforma']::public.app_role[]
    WHEN 'platform.plans.manage'             THEN ARRAY['admin_plataforma']::public.app_role[]
    WHEN 'platform.billing.view'             THEN ARRAY['admin_plataforma']::public.app_role[]
    WHEN 'platform.billing.register_payment' THEN ARRAY['admin_plataforma']::public.app_role[]
    WHEN 'platform.billing.manage'           THEN ARRAY['admin_plataforma']::public.app_role[]
    WHEN 'platform.audit.view'               THEN ARRAY['admin_plataforma']::public.app_role[]
    WHEN 'platform.support.open_context'     THEN ARRAY['admin_plataforma']::public.app_role[]
    ELSE '{}'::public.app_role[]
  END
$function$;

-- ---------------------------------------------------------------------------
-- Configuracao singleton do billing por uso.
-- ---------------------------------------------------------------------------
create table if not exists private.usage_billing_config (
  id smallint primary key default 1 check (id = 1),
  enabled boolean not null default true,
  free_orders_per_month integer not null default 50 check (free_orders_per_month >= 0),
  price_per_order_cents integer not null default 129 check (price_per_order_cents >= 0),
  currency text not null default 'BRL',
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into private.usage_billing_config (id) values (1) on conflict (id) do nothing;

revoke all on private.usage_billing_config from public, anon, authenticated;

create or replace function private.usage_billing_config_json(_cfg private.usage_billing_config)
returns jsonb
language sql
immutable
set search_path to 'pg_catalog', 'public', 'private'
as $$
  select jsonb_build_object(
    'enabled', _cfg.enabled,
    'freeOrdersPerMonth', _cfg.free_orders_per_month,
    'pricePerOrderCents', _cfg.price_per_order_cents,
    'currency', _cfg.currency,
    'updatedBy', _cfg.updated_by,
    'updatedAt', _cfg.updated_at
  );
$$;

revoke all on function private.usage_billing_config_json(private.usage_billing_config) from public, anon, authenticated;
grant execute on function private.usage_billing_config_json(private.usage_billing_config) to service_role;

-- ---------------------------------------------------------------------------
-- Leitura da configuracao (admin da plataforma).
-- ---------------------------------------------------------------------------
create or replace function public.admin_get_usage_billing_config()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'private', 'pg_temp'
as $$
declare
  _cfg private.usage_billing_config;
begin
  if not private.has_permission('platform.billing.view'::public.app_permission, null) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  select * into _cfg from private.usage_billing_config where id = 1;
  return private.usage_billing_config_json(_cfg);
end;
$$;

revoke all on function public.admin_get_usage_billing_config() from public, anon;
grant execute on function public.admin_get_usage_billing_config() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Atualizacao da configuracao (admin da plataforma), com auditoria
-- antes/depois. Nenhum outro caminho escreve nesta tabela.
-- ---------------------------------------------------------------------------
create or replace function public.admin_update_usage_billing_config(
  _enabled boolean,
  _free_orders_per_month integer,
  _price_per_order_cents integer
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $$
declare
  _uid uuid := auth.uid();
  _before private.usage_billing_config;
  _after private.usage_billing_config;
begin
  if not private.has_permission('platform.billing.manage'::public.app_permission, null) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if _enabled is null then
    raise exception 'INVALID_ENABLED' using errcode = 'P0001';
  end if;
  if _free_orders_per_month is null or _free_orders_per_month < 0 or _free_orders_per_month > 100000 then
    raise exception 'INVALID_FREE_ALLOWANCE' using errcode = 'P0001';
  end if;
  if _price_per_order_cents is null or _price_per_order_cents < 0 or _price_per_order_cents > 1000000 then
    raise exception 'INVALID_PRICE_PER_ORDER' using errcode = 'P0001';
  end if;

  select * into _before from private.usage_billing_config where id = 1 for update;

  update private.usage_billing_config
     set enabled = _enabled,
         free_orders_per_month = _free_orders_per_month,
         price_per_order_cents = _price_per_order_cents,
         updated_by = _uid,
         updated_at = now()
   where id = 1
  returning * into _after;

  insert into public.audit_logs(store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
  values (null, _uid, 'admin', 'platform.usage_billing_config_updated', 'usage_billing_config', null,
    jsonb_build_object(
      'before', private.usage_billing_config_json(_before),
      'after', private.usage_billing_config_json(_after)
    ));

  return private.usage_billing_config_json(_after);
end;
$$;

revoke all on function public.admin_update_usage_billing_config(boolean, integer, integer) from public, anon;
grant execute on function public.admin_update_usage_billing_config(boolean, integer, integer) to authenticated, service_role;
