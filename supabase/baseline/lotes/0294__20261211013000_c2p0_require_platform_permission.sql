-- Lote C2-P0 (Programa Perfeicao, Ciclo 2) — cria a funcao
-- private.require_platform_permission, chamada pelo lote 0192 mas NUNCA
-- definida no baseline.
--
-- O lote 0192 criou public.admin_list_other_profile_demand() com a guarda
--   perform private.require_platform_permission('platform.stores.view');
-- mas nenhuma definicao de private.require_platform_permission existe nos
-- lotes 0001-0293 (provado por varredura do baseline). Como o corpo de
-- funcoes plpgsql so resolve nomes em tempo de execucao, o replay nunca
-- acusou o problema: a RPC nasce quebrada e TODA chamada falha com
--   42883: function private.require_platform_permission(unknown)
--          does not exist
-- Provado no banco vivo em 11/12/2026 via app: a tela "Novos modelos"
-- (/admin/modelos-solicitados) era a unica das 5 telas do P0 que seguia em
-- erro depois das correcoes de chave (D-097) e de bind do rpc no cliente
-- de servidor — o erro vinha do banco, nao da camada de aplicacao.
--
-- Desenho (mesma central de autorizacao das demais guardas):
--   * A funcao delega para private.has_permission (lote 0008), que ja
--     trata permissoes 'platform.%': exige papel ativo admin_plataforma
--     e rejeita loja alvo. Nenhuma regra nova e inventada aqui.
--   * O erro segue a convencao de private.require_permission (lote 0079):
--     excecao 'FORBIDDEN' com errcode P0001.
--   * Grants espelham os de private.has_permission no lote 0008:
--     revoke de PUBLIC + execute para authenticated/service_role.
--   * Idempotente (CREATE OR REPLACE) e sem tocar em dados.

create or replace function private.require_platform_permission(_permission public.app_permission)
returns void
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if not private.has_permission(_permission, null) then
    raise exception 'FORBIDDEN' using errcode = 'P0001';
  end if;
end;
$$;

comment on function private.require_platform_permission(public.app_permission) is
  'Guarda de plataforma: exige a permissao platform.* via private.has_permission (papel admin_plataforma ativo). Criada no lote 0294 — o lote 0192 a chamava sem ela existir.';

revoke all on function private.require_platform_permission(public.app_permission) from public;
grant execute on function private.require_platform_permission(public.app_permission) to authenticated, service_role;
