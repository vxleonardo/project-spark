-- Lote L1 / Onda 2 (Perfeicao) — leitura PUBLICA e minima da config de
-- billing por uso (lote 0287), para a landing derivar os claims comerciais
-- da configuracao real em vez de prometer numeros escritos a mao.
--
-- A config vive em private.usage_billing_config (singleton, so admin le
-- via admin_get_usage_billing_config). Esta RPC expoe SOMENTE os tres
-- campos que a landing pode afirmar em publico — enabled,
-- freeOrdersPerMonth, pricePerOrderCents (+ currency) — sem updatedBy,
-- sem historico, sem nenhum dado de loja. SECURITY DEFINER com
-- search_path fixo, mesmo padrao das demais RPCs publicas do baseline.
--
-- Enquanto este lote nao for aplicado no banco vivo, a landing recebe
-- erro da RPC e cai para textos genericos verdadeiros (sem numeros) —
-- comportamento seguro por desenho.

create or replace function public.get_public_usage_billing_config()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'private', 'pg_temp'
as $$
declare
  _cfg private.usage_billing_config;
begin
  select * into _cfg from private.usage_billing_config where id = 1;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'enabled', _cfg.enabled,
    'freeOrdersPerMonth', _cfg.free_orders_per_month,
    'pricePerOrderCents', _cfg.price_per_order_cents,
    'currency', _cfg.currency
  );
end;
$$;

revoke all on function public.get_public_usage_billing_config() from public;
grant execute on function public.get_public_usage_billing_config() to anon, authenticated, service_role;
