-- LOTE H (melhoria Comandiva) — segredo do trabalhador iFood no Vault,
-- mesmo desenho do verificador do smart-delivery (lote 0136): o cron
-- chama a Edge comandiva-ifood-worker com o header
-- x-comandiva-worker-secret e a funcao confere contra o Vault.
-- O segredo em si e criado na ativacao (ver ativacao-ifood.md); sem
-- ele, o trabalhador responde 401 e nada roda.
create or replace function public.backend_verify_ifood_worker_secret(_candidate text)
returns boolean
language sql
stable
security definer
set search_path='pg_catalog','vault'
as $$
  select coalesce(
    nullif(btrim(_candidate),'') is not null
    and exists(
      select 1
      from vault.decrypted_secrets s
      where s.name='comandiva_ifood_worker_secret'
        and encode(extensions.digest(s.decrypted_secret, 'sha256'), 'hex')
          = encode(extensions.digest(_candidate, 'sha256'), 'hex')
    ),false
  );
$$;

revoke all on function public.backend_verify_ifood_worker_secret(text) from public,anon,authenticated;
grant execute on function public.backend_verify_ifood_worker_secret(text) to service_role;
