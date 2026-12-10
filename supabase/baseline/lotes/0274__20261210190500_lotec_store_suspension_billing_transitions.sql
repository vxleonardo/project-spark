-- LOTE C (melhoria Comandiva) — AD-10 + AD-11.
-- AD-10: suspender a loja NAO suspendia a cobranca: admin_suspend_store so
-- fazia UPDATE em stores, e a separacao loja x assinatura (lote 0054) nao
-- tinha nenhuma acao combinada — loja suspensa por inadimplencia podia
-- continuar sendo cobrada sem o dono perceber.
-- AD-11: admin_reactivate_store forcava status='ativa' a partir de QUALQUER
-- estado (inclusive em_implantacao e inativa), sem validar transicao, sem
-- motivo e sem pre-condicao.
-- Correcao (preservando a intencao de seguranca do lote 0054):
--  * transicoes de loja validadas no servidor: suspender so de
--    ativa/em_implantacao; reativar SO de suspensa; qualquer salto ilegal
--    retorna INVALID_TRANSITION estruturado (P0001, mesmo padrao do dominio
--    de pedidos);
--  * suspender a loja suspende junto a assinatura vigente
--    (store_subscriptions: 1 por loja), gravando o status anterior e a
--    origem ('store_suspension') nas colunas novas;
--  * reativar restaura a assinatura SOMENTE quando a suspensao dela veio da
--    suspensao da loja — assinatura suspensa por motivo de cobranca/
--    provedor NUNCA revive junto (a protecao do lote 0054 continua valendo);
--  * auditoria dos dois lados (stores e store_subscriptions) em cada
--    operacao, com before/after no contexto;
--  * reativar ganha _reason opcional (default null; a assinatura antiga e
--    removida e a nova a substitui — chamadas com 1 argumento continuam
--    resolvendo pelo default). A pausa/retomada real na Stripe depende do
--    segredo (Lote F); aqui fica o estado interno coerente + trilha, com
--    'providerSync' marcado como pendente no contexto da auditoria.

alter table public.store_subscriptions
  add column if not exists suspended_from_status public.subscription_status;
alter table public.store_subscriptions
  add column if not exists suspension_origin text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'store_subscriptions_suspension_origin_check'
  ) then
    alter table public.store_subscriptions
      add constraint store_subscriptions_suspension_origin_check
      check (suspension_origin is null or suspension_origin in ('store_suspension','billing','provider'));
  end if;
end;
$$;

create or replace function public.admin_suspend_store(_store_id uuid, _reason text)
returns void
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $$
declare
  _store public.stores;
  _sub public.store_subscriptions;
  _sub_suspended boolean := false;
begin
  if not private.has_permission('platform.stores.suspend'::public.app_permission, null) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if nullif(btrim(coalesce(_reason, '')), '') is null then
    raise exception 'REASON_REQUIRED' using errcode = '22023';
  end if;

  select * into _store from public.stores where id = _store_id for update;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;

  -- AD-11: transicao validada — suspender so faz sentido de ativa/em_implantacao.
  if _store.status not in ('ativa', 'em_implantacao') then
    raise exception 'INVALID_TRANSITION' using errcode = 'P0001';
  end if;

  update public.stores
     set status = 'suspensa', updated_at = now()
   where id = _store_id;

  -- AD-10: a suspensao da loja suspende junto a cobranca/assinatura vigente,
  -- lembrando o status anterior e a origem para a reativacao restaurar so o
  -- que esta suspensao causou. Assinatura cancelada ou ja suspensa por outro
  -- motivo (billing/provider) nao e tocada.
  select * into _sub from public.store_subscriptions where store_id = _store_id for update;
  if found and _sub.status in ('ativa', 'inadimplente', 'cortesia') then
    update public.store_subscriptions
       set status = 'suspensa',
           suspended_from_status = _sub.status,
           suspension_origin = 'store_suspension',
           updated_at = now()
     where id = _sub.id;
    _sub_suspended := true;

    insert into public.audit_logs(store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
    values (_store_id, auth.uid(), 'admin', 'platform.store_subscription_suspended', 'store_subscriptions', _sub.id,
      jsonb_build_object(
        'reason', left(btrim(_reason), 500),
        'fromStatus', _sub.status::text,
        'toStatus', 'suspensa',
        'origin', 'store_suspension',
        'providerSync', 'pending_provider_secret'
      ));
  end if;

  insert into public.audit_logs(store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
  values (_store_id, auth.uid(), 'admin', 'platform.store_suspended', 'stores', _store_id,
    jsonb_build_object(
      'reason', left(btrim(_reason), 500),
      'fromStatus', _store.status::text,
      'subscriptionSuspended', _sub_suspended,
      'subscriptionStatus', case when _sub.id is null then null
                                 when _sub_suspended then 'suspensa'
                                 else _sub.status::text end
    ));
end;
$$;

drop function if exists public.admin_reactivate_store(uuid);

create or replace function public.admin_reactivate_store(_store_id uuid, _reason text default null)
returns void
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $$
declare
  _store public.stores;
  _sub public.store_subscriptions;
  _reason text := nullif(btrim(coalesce(_reason, '')), '');
  _sub_restored boolean := false;
  _restored_status public.subscription_status;
begin
  if not private.has_permission('platform.stores.reactivate'::public.app_permission, null) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if _reason is not null and length(_reason) > 500 then
    raise exception 'REASON_TOO_LONG' using errcode = '22023';
  end if;

  select * into _store from public.stores where id = _store_id for update;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;

  -- AD-11: reativar SO a partir de suspensa. em_implantacao segue o fluxo de
  -- implantacao; inativa e terminal para esta operacao; ativa ja esta ativa.
  if _store.status <> 'suspensa' then
    raise exception 'INVALID_TRANSITION' using errcode = 'P0001';
  end if;

  update public.stores
     set status = 'ativa', updated_at = now()
   where id = _store_id;

  -- Restaura a assinatura apenas se a suspensao dela nasceu desta suspensao
  -- de loja (origem 'store_suspension'). Suspensao por cobranca/provedor
  -- continua suspensa — reativar a loja nunca revive cobranca por acidente.
  select * into _sub from public.store_subscriptions where store_id = _store_id for update;
  if found and _sub.status = 'suspensa' and _sub.suspension_origin = 'store_suspension' then
    _restored_status := coalesce(_sub.suspended_from_status, 'ativa'::public.subscription_status);
    update public.store_subscriptions
       set status = _restored_status,
           suspended_from_status = null,
           suspension_origin = null,
           updated_at = now()
     where id = _sub.id;
    _sub_restored := true;

    insert into public.audit_logs(store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
    values (_store_id, auth.uid(), 'admin', 'platform.store_subscription_restored', 'store_subscriptions', _sub.id,
      jsonb_build_object(
        'reason', _reason,
        'fromStatus', 'suspensa',
        'toStatus', _restored_status::text,
        'origin', 'store_suspension',
        'providerSync', 'pending_provider_secret'
      ));
  end if;

  insert into public.audit_logs(store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
  values (_store_id, auth.uid(), 'admin', 'platform.store_reactivated', 'stores', _store_id,
    jsonb_build_object(
      'reason', _reason,
      'fromStatus', 'suspensa',
      'subscriptionRestored', _sub_restored,
      'subscriptionStatus', case when _sub.id is null then null
                                 when _sub_restored then _restored_status::text
                                 else _sub.status::text end
    ));
end;
$$;

revoke all on function public.admin_reactivate_store(uuid, text) from public, anon;
grant execute on function public.admin_reactivate_store(uuid, text) to authenticated, service_role;
