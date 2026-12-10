-- LOTE D (melhoria Comandiva) — visualizador de auditoria da plataforma
-- (roadmap P0.2). Os Lotes A/C passaram a gravar eventos sensiveis em
-- public.audit_logs (payment.refund_intent_created,
-- platform.professional_service_*, platform.store_suspended /
-- store_subscription_suspended / store_reactivated /
-- store_subscription_restored, store.team_member_*), mas NENHUMA tela
-- os mostrava: a unica RPC de leitura era get_platform_recent_errors,
-- restrita a action='app.error'.
--
-- admin_list_audit_logs lista o log central com filtros (acao exata,
-- tipo de ator, loja, busca textual em acao/entidade e periodo), com a
-- mesma guarda de get_platform_recent_errors:
-- private.has_permission('platform.audit.view', NULL) — somente
-- admin_plataforma. Retorna pagina + total para a tela /admin/auditoria.

create or replace function public.admin_list_audit_logs(
  _action text default null,
  _actor_kind text default null,
  _store_id uuid default null,
  _search text default null,
  _since timestamptz default null,
  _limit integer default 50,
  _offset integer default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _lim integer := least(greatest(coalesce(_limit, 50), 1), 200);
  _off integer := greatest(coalesce(_offset, 0), 0);
  _q text := nullif(btrim(coalesce(_search, '')), '');
  _rows jsonb;
  _total bigint;
begin
  if not private.has_permission('platform.audit.view'::public.app_permission, null) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  select count(*) into _total
    from public.audit_logs a
   where (_action is null or a.action = _action)
     and (_actor_kind is null or a.actor_kind = _actor_kind)
     and (_store_id is null or a.store_id = _store_id)
     and (_since is null or a.created_at >= _since)
     and (_q is null or (a.action ilike '%' || _q || '%' or a.entity ilike '%' || _q || '%'));

  select coalesce(jsonb_agg(x.obj order by x.created_at desc), '[]'::jsonb)
    into _rows
    from (
      select jsonb_build_object(
               'id', a.id,
               'storeId', a.store_id,
               'storeName', s.name,
               'actorUserId', a.actor_user_id,
               'actorKind', a.actor_kind,
               'action', a.action,
               'entity', a.entity,
               'entityId', a.entity_id,
               'context', a.context,
               'createdAt', a.created_at) as obj,
             a.created_at
        from public.audit_logs a
        left join public.stores s on s.id = a.store_id
       where (_action is null or a.action = _action)
         and (_actor_kind is null or a.actor_kind = _actor_kind)
         and (_store_id is null or a.store_id = _store_id)
         and (_since is null or a.created_at >= _since)
         and (_q is null or (a.action ilike '%' || _q || '%' or a.entity ilike '%' || _q || '%'))
       order by a.created_at desc
       limit _lim offset _off
    ) x;

  return jsonb_build_object('items', _rows, 'total', _total, 'limit', _lim, 'offset', _off);
end;
$function$;

revoke all on function public.admin_list_audit_logs(text, text, uuid, text, timestamptz, integer, integer) from public, anon;
grant execute on function public.admin_list_audit_logs(text, text, uuid, text, timestamptz, integer, integer) to authenticated, service_role;
