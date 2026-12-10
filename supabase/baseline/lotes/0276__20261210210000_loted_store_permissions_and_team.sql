-- LOTE D (melhoria Comandiva) — navegacao da loja filtrada por papel
-- (issue #45) e gestao de equipe da loja (LJ-8 da auditoria funcional).
--
-- Ate aqui NENHUMA RPC devolvia ao cliente as permissoes efetivas do
-- usuario numa loja: a navegacao mostrava todos os itens para todos os
-- papeis e cada tela falhava (ou zerava) no servidor. E as permissoes
-- team.* existiam na matriz (lote 0008/0031) sem nenhuma RPC que as
-- usasse — nao havia como listar, convidar, trocar o papel ou
-- ativar/desativar um membro da equipe.
--
-- Este lote cria a fonte unica dessas leituras/escritas:
--   public.get_my_store_permissions(uuid)      — papeis + permissoes
--     efetivas de auth.uid() na loja (matriz private.permission_roles),
--     consumida pelo shell da loja (nav) e pela tela de Equipe.
--   public.list_store_team_members(uuid)       — guarda team.view.
--   public.set_store_team_member_role(...)     — guarda team.change_role
--     (so proprietario); nao altera o proprio papel; o ultimo
--     proprietario ativo nao pode ser rebaixado (LAST_OWNER).
--   public.set_store_team_member_active(...)   — guarda team.disable
--     (so proprietario); nao desativa a si mesmo; idem LAST_OWNER.
--   public.backend_link_store_team_member(...) — SOMENTE service_role:
--     chamada pela server function de convite depois de localizar/criar
--     o usuario Auth; ela mesma confere team.invite do ATOR (a matriz
--     reserva o convite ao proprietario), garante o perfil, aplica o
--     papel e audita (store.team_member_invited).
--
-- Semantica de papel nesta superficie: UMA linha de papel de loja por
-- membro/loja (a troca de papel substitui a linha anterior; o historico
-- fica em audit_logs). Sem isso, desativar/reativar um membro
-- ressuscitaria papeis ja substituidos. O papel 'entregador' NAO e
-- gerido aqui — entregadores vivem em Entregas e a linha deles em
-- user_roles fica intacta.

-- 1. Permissoes efetivas do usuario na loja -------------------------
create or replace function public.get_my_store_permissions(_store_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _uid uuid := auth.uid();
  _roles public.app_role[] := '{}';
  _perms public.app_permission[] := '{}';
begin
  if _uid is null then
    raise exception 'UNAUTHENTICATED' using errcode = 'P0001';
  end if;

  if not exists (select 1 from public.user_profiles p where p.id = _uid and p.is_active) then
    return jsonb_build_object('store_id', _store_id, 'roles', '[]'::jsonb,
                              'permissions', '[]'::jsonb, 'is_store_manager', false);
  end if;

  select coalesce(array_agg(distinct r.role), '{}')
    into _roles
    from public.user_roles r
   where r.user_id = _uid and r.store_id = _store_id and r.is_active;

  select coalesce(array_agg(p order by p), '{}')
    into _perms
    from unnest(enum_range(null::public.app_permission)) as p
   where private.permission_roles(p) && _roles;

  return jsonb_build_object(
    'store_id', _store_id,
    'roles', to_jsonb(_roles),
    'permissions', to_jsonb(_perms),
    'is_store_manager', coalesce(_roles && array['proprietario','gerente']::public.app_role[], false)
  );
end;
$function$;

revoke all on function public.get_my_store_permissions(uuid) from public, anon;
grant execute on function public.get_my_store_permissions(uuid) to authenticated, service_role;

-- 2. Membros da equipe (papeis de loja; entregador fica fora) --------
create or replace function public.list_store_team_members(_store_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _store uuid;
  _uid uuid := auth.uid();
  _rows jsonb;
begin
  _store := private.resolve_store(_store_id);
  perform private.require_permission('team.view', _store);

  select coalesce(jsonb_agg(x.obj order by x.ord, x.name), '[]'::jsonb)
    into _rows
    from (
      select jsonb_build_object(
               'userId', m.user_id,
               'fullName', p.full_name,
               'email', u.email,
               'role', m.role,
               'isActive', m.is_active,
               'isSelf', m.user_id = _uid,
               'createdAt', m.created_at) as obj,
             case m.role when 'proprietario' then 0 when 'gerente' then 1
                         when 'atendente' then 2 else 3 end as ord,
             lower(coalesce(p.full_name, '')) as name
        from (
          select user_id,
                 (array_agg(role order by case role when 'proprietario' then 0
                        when 'gerente' then 1 when 'atendente' then 2 else 3 end))[1] as role,
                 bool_or(is_active) as is_active,
                 min(created_at) as created_at
            from public.user_roles
           where store_id = _store
             and role in ('proprietario','gerente','atendente','cozinha')
           group by user_id
        ) m
        join public.user_profiles p on p.id = m.user_id
        left join auth.users u on u.id = m.user_id
    ) x;

  return jsonb_build_object('storeId', _store, 'members', _rows);
end;
$function$;

revoke all on function public.list_store_team_members(uuid) from public, anon;
grant execute on function public.list_store_team_members(uuid) to authenticated, service_role;

-- 3. Trocar o papel de um membro -------------------------------------
create or replace function public.set_store_team_member_role(
  _store_id uuid, _user_id uuid, _role public.app_role)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _store uuid;
  _uid uuid := auth.uid();
  _current public.app_role;
begin
  _store := private.resolve_store(_store_id);
  perform private.require_permission('team.change_role', _store);

  if _role not in ('proprietario','gerente','atendente','cozinha') then
    raise exception 'INVALID_ROLE' using errcode = 'P0001';
  end if;
  if _user_id = _uid then
    raise exception 'CANNOT_CHANGE_OWN_ROLE' using errcode = 'P0001';
  end if;

  select role into _current
    from public.user_roles
   where user_id = _user_id and store_id = _store
     and role in ('proprietario','gerente','atendente','cozinha')
   order by is_active desc,
            case role when 'proprietario' then 0 when 'gerente' then 1
                      when 'atendente' then 2 else 3 end
   limit 1;
  if _current is null then
    raise exception 'MEMBER_NOT_FOUND' using errcode = 'P0001';
  end if;

  if _current = 'proprietario' and _role <> 'proprietario'
     and not exists (select 1 from public.user_roles r
                      where r.store_id = _store and r.role = 'proprietario'
                        and r.is_active and r.user_id <> _user_id) then
    raise exception 'LAST_OWNER' using errcode = 'P0001';
  end if;

  insert into public.user_roles (user_id, store_id, role, is_active)
  values (_user_id, _store, _role, true)
  on conflict (user_id, store_id, role) where store_id is not null
  do update set is_active = true, updated_at = now();

  delete from public.user_roles
   where user_id = _user_id and store_id = _store
     and role in ('proprietario','gerente','atendente','cozinha')
     and role <> _role;

  insert into public.audit_logs (store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
  values (_store, _uid, 'loja', 'store.team_member_role_changed', 'user_roles', _user_id,
          jsonb_build_object('fromRole', _current, 'toRole', _role));

  return jsonb_build_object('ok', true, 'userId', _user_id, 'role', _role);
end;
$function$;

revoke all on function public.set_store_team_member_role(uuid, uuid, public.app_role) from public, anon;
grant execute on function public.set_store_team_member_role(uuid, uuid, public.app_role) to authenticated, service_role;

-- 4. Ativar/desativar o acesso de um membro --------------------------
create or replace function public.set_store_team_member_active(
  _store_id uuid, _user_id uuid, _active boolean)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _store uuid;
  _uid uuid := auth.uid();
begin
  _store := private.resolve_store(_store_id);
  perform private.require_permission('team.disable', _store);

  if _user_id = _uid then
    raise exception 'CANNOT_CHANGE_OWN_ACCESS' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.user_roles
                  where user_id = _user_id and store_id = _store
                    and role in ('proprietario','gerente','atendente','cozinha')) then
    raise exception 'MEMBER_NOT_FOUND' using errcode = 'P0001';
  end if;

  if not coalesce(_active, true)
     and exists (select 1 from public.user_roles
                  where user_id = _user_id and store_id = _store
                    and role = 'proprietario' and is_active)
     and not exists (select 1 from public.user_roles r
                      where r.store_id = _store and r.role = 'proprietario'
                        and r.is_active and r.user_id <> _user_id) then
    raise exception 'LAST_OWNER' using errcode = 'P0001';
  end if;

  update public.user_roles
     set is_active = coalesce(_active, true), updated_at = now()
   where user_id = _user_id and store_id = _store
     and role in ('proprietario','gerente','atendente','cozinha');

  insert into public.audit_logs (store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
  values (_store, _uid, 'loja', 'store.team_member_access_changed', 'user_roles', _user_id,
          jsonb_build_object('active', coalesce(_active, true)));

  return jsonb_build_object('ok', true, 'userId', _user_id, 'isActive', coalesce(_active, true));
end;
$function$;

revoke all on function public.set_store_team_member_active(uuid, uuid, boolean) from public, anon;
grant execute on function public.set_store_team_member_active(uuid, uuid, boolean) to authenticated, service_role;

-- 5. Vinculo do convite (somente service_role) ------------------------
create or replace function public.backend_link_store_team_member(
  _actor_user_id uuid, _store_id uuid, _target_user_id uuid,
  _full_name text, _role public.app_role)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
declare
  _store uuid;
  _actor_roles public.app_role[] := '{}';
  _name text;
  _previous public.app_role;
begin
  -- Sem private.resolve_store: quem executa e a service_role (sem
  -- auth.uid()); a loja e validada diretamente e o ator, abaixo.
  if not exists (select 1 from public.stores s where s.id = _store_id) then
    raise exception 'STORE_NOT_FOUND' using errcode = 'P0001';
  end if;
  _store := _store_id;

  if _role not in ('proprietario','gerente','atendente','cozinha') then
    raise exception 'INVALID_ROLE' using errcode = 'P0001';
  end if;

  -- team.invite e exclusivo do proprietario na matriz; a RPC confere o
  -- ATOR explicitamente porque quem executa e a service_role.
  select coalesce(array_agg(distinct r.role), '{}')
    into _actor_roles
    from public.user_roles r
   where r.user_id = _actor_user_id and r.store_id = _store and r.is_active;
  if not (private.permission_roles('team.invite'::public.app_permission) && _actor_roles)
     or not exists (select 1 from public.user_profiles p
                     where p.id = _actor_user_id and p.is_active) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  _name := nullif(btrim(coalesce(_full_name, '')), '');
  insert into public.user_profiles (id, full_name, display_name, is_active)
  values (_target_user_id, _name, _name, true)
  on conflict (id) do update
    set full_name = coalesce(public.user_profiles.full_name, excluded.full_name),
        display_name = coalesce(public.user_profiles.display_name, excluded.display_name),
        updated_at = now();

  select role into _previous
    from public.user_roles
   where user_id = _target_user_id and store_id = _store
     and role in ('proprietario','gerente','atendente','cozinha')
   order by is_active desc,
            case role when 'proprietario' then 0 when 'gerente' then 1
                      when 'atendente' then 2 else 3 end
   limit 1;

  -- Reconvidar o ultimo proprietario ativo com outro papel o trancaria
  -- fora da propria loja; a mesma trava de set_store_team_member_role.
  if _previous = 'proprietario' and _role <> 'proprietario'
     and not exists (select 1 from public.user_roles r
                      where r.store_id = _store and r.role = 'proprietario'
                        and r.is_active and r.user_id <> _target_user_id) then
    raise exception 'LAST_OWNER' using errcode = 'P0001';
  end if;

  insert into public.user_roles (user_id, store_id, role, is_active)
  values (_target_user_id, _store, _role, true)
  on conflict (user_id, store_id, role) where store_id is not null
  do update set is_active = true, updated_at = now();

  delete from public.user_roles
   where user_id = _target_user_id and store_id = _store
     and role in ('proprietario','gerente','atendente','cozinha')
     and role <> _role;

  insert into public.audit_logs (store_id, actor_user_id, actor_kind, action, entity, entity_id, context)
  values (_store, _actor_user_id, 'loja', 'store.team_member_invited', 'user_roles', _target_user_id,
          jsonb_build_object('role', _role, 'previousRole', _previous));

  return jsonb_build_object('ok', true, 'userId', _target_user_id,
                            'role', _role, 'previousRole', _previous);
end;
$function$;

revoke all on function public.backend_link_store_team_member(uuid, uuid, uuid, text, public.app_role) from public, anon, authenticated;
grant execute on function public.backend_link_store_team_member(uuid, uuid, uuid, text, public.app_role) to service_role;

-- 6. Pre-autorizacao do convite para a Edge (service_role) ------------
-- A Edge pediu-backend-api confere o ator ANTES de criar qualquer
-- usuario no Auth (mesmo padrao de backend_authorize_store_manager);
-- backend_link_store_team_member continua sendo a barreira final.
create or replace function public.backend_authorize_team_invite(
  _actor_user_id uuid, _store_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'private', 'pg_temp'
as $function$
  select exists (select 1 from public.user_profiles p
                  where p.id = _actor_user_id and p.is_active)
     and coalesce((
           select private.permission_roles('team.invite'::public.app_permission)
                  && array_agg(distinct r.role)
             from public.user_roles r
            where r.user_id = _actor_user_id and r.store_id = _store_id and r.is_active
         ), false);
$function$;

revoke all on function public.backend_authorize_team_invite(uuid, uuid) from public, anon, authenticated;
grant execute on function public.backend_authorize_team_invite(uuid, uuid) to service_role;
