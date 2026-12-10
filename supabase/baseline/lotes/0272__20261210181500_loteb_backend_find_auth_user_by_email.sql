-- LOTE B (melhoria Comandiva) — apoio a recuperacao do provisionamento de
-- entregador (issue #2). A Edge pediu-backend-api precisa localizar um usuario
-- Auth orfao pelo e-mail sintetico (criado numa tentativa anterior cuja
-- resposta se perdeu) para REUTILIZA-LO em vez de queimar o identificador.
-- O admin API do Supabase nao oferece busca por e-mail; esta RPC cobre isso
-- com grant SOMENTE para service_role (a Edge). Nenhum outro papel executa.

create function public.backend_find_auth_user_id_by_email(_email text)
returns uuid
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
  select u.id
    from auth.users u
   where lower(u.email) = lower(nullif(btrim(coalesce(_email, '')), ''))
   order by u.created_at asc
   limit 1
$function$;

revoke all on function public.backend_find_auth_user_id_by_email(text) from public;
grant execute on function public.backend_find_auth_user_id_by_email(text) to service_role;
