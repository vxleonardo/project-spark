-- Lote C3 (Programa Perfeicao, Ciclo 3) — cria as DUAS funcoes que o
-- lote 0223 chama mas nenhuma fundacao definiu:
--   public.backend_quote_store_payout(uuid, integer, text)
--   private.compute_payout_target_release_at(text, timestamptz)
--
-- Cadeia quebrada: Financeiro do lojista -> "Solicitar payout" chama
--   public.request_my_store_payout (lote 0223)
--     -> public.backend_quote_store_payout(...)          (42883)
--     -> private.compute_payout_target_release_at(...)  (42883)
-- TODA solicitacao de payout falha hoje, mesmo com saldo disponivel.
-- (A tela do Financeiro so LE — lote 0297 — por isso o defeito nao
-- apareceu no reteste de leitura; ele mora no caminho de ESCRITA.)
--
-- Semantica reconstruida do que JA existe — nada inventado:
--   * Velocidades: o cliente so envia standard|daily|fast|instant
--     (zod em src/lib/store-finance.functions.ts) — as mesmas 4 colunas
--     de taxa de private.financial_fee_policy (lote 0155:
--     payout_standard_fee_bps=0, payout_daily_fee_bps=49,
--     payout_fast_fee_bps=99, payout_instant_fee_bps=199).
--   * Taxa: lida da policy 'default' (configuravel no banco, nunca
--     hardcoded aqui); fee = floor(gross * bps / 10000), a convencao de
--     arredondamento do lote 0163; net = gross - fee — exatamente as 4
--     chaves que o lote 0223 le do retorno (payout_speed,
--     payout_fee_bps, payout_fee_cents, net_payout_cents).
--   * Minimo: devolvido como informacao a partir de
--     private.store_payout_preferences (fallback 1000, o mesmo do
--     resumo do lote 0223 quando nao ha preferencia gravada). A quote
--     NAO bloqueia: quem decide a UX do minimo e a tela, como hoje.
--   * Liberacao (target_release_at): a disponibilidade REAL do dinheiro
--     ja e governada por store_settlement_entries.available_at — o
--     request so enxerga saldo com available_at <= now(). Retencao
--     EXTRA por velocidade NAO existe em nenhum documento/config do
--     projeto; ela passa a ser CONFIGURAVEL na propria policy:
--     metadata jsonb com chaves payout_release_delay_days_standard /
--     _daily / _fast / _instant (numero de dias, >= 0). Sem a chave, o
--     atraso e 0 (sem retencao extra) — comportamento neutro que nao
--     inventa prazo de dinheiro. Decisao registrada: D-100.
--   * Erros na convencao do chamador (lote 0223): validacao usa
--     errcode 22023 (INVALID_* / IDEMPOTENCY_KEY_REQUIRED /
--     NO_AVAILABLE_BALANCE sao dessa familia no mesmo arquivo).
--   * Grants no padrao da familia backend_* (lote 0265): revoke de
--     public/anon/authenticated. O chamador e SECURITY DEFINER
--     (request_my_store_payout), como nas demais backend_*.

create or replace function public.backend_quote_store_payout(
  _store_id uuid,
  _gross_cents integer,
  _payout_speed text
)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'pg_catalog','public','private'
as $$
declare
  s text := lower(btrim(coalesce(_payout_speed,'')));
  _bps integer;
  _fee integer;
  _minimum integer;
  _currency text;
begin
  if _gross_cents is null or _gross_cents <= 0 then
    raise exception 'INVALID_PAYOUT_AMOUNT' using errcode = '22023';
  end if;

  select case s
           when 'standard' then p.payout_standard_fee_bps
           when 'daily'    then p.payout_daily_fee_bps
           when 'fast'     then p.payout_fast_fee_bps
           when 'instant'  then p.payout_instant_fee_bps
         end,
         p.currency
    into _bps, _currency
    from private.financial_fee_policy p
   where p.policy_key = 'default';

  if _bps is null then
    if s not in ('standard','daily','fast','instant') then
      raise exception 'INVALID_PAYOUT_SPEED' using errcode = '22023';
    end if;
    raise exception 'PAYOUT_FEE_POLICY_MISSING' using errcode = 'P0001';
  end if;

  _fee := floor(_gross_cents::numeric * _bps / 10000.0)::integer;

  select coalesce(p.minimum_payout_cents, 1000)
    into _minimum
    from (select 1) _t
    left join private.store_payout_preferences p
      on p.store_id = _store_id;

  return jsonb_build_object(
    'store_id', _store_id,
    'payout_speed', s,
    'gross_cents', _gross_cents,
    'payout_fee_bps', _bps,
    'payout_fee_cents', _fee,
    'net_payout_cents', _gross_cents - _fee,
    'minimum_payout_cents', coalesce(_minimum, 1000),
    'currency', coalesce(_currency, 'BRL')
  );
end;
$$;

revoke all on function public.backend_quote_store_payout(uuid, integer, text) from public, anon, authenticated;

comment on function public.backend_quote_store_payout(uuid, integer, text) is
  'Cotacao de payout da loja: taxa por velocidade lida de private.financial_fee_policy (lote 0155), fee=floor(gross*bps/10000). Criada no lote 0300 — o lote 0223 a chamava sem ela existir e toda solicitacao de payout falhava 42883.';

create or replace function private.compute_payout_target_release_at(
  _payout_speed text,
  _requested_at timestamptz
)
returns timestamptz
language plpgsql
stable
set search_path to 'pg_catalog','public','private'
as $$
declare
  s text := lower(btrim(coalesce(_payout_speed,'')));
  _delay_days numeric;
begin
  if s not in ('standard','daily','fast','instant') then
    raise exception 'INVALID_PAYOUT_SPEED' using errcode = '22023';
  end if;

  select nullif(p.metadata ->> ('payout_release_delay_days_' || s), '')::numeric
    into _delay_days
    from private.financial_fee_policy p
   where p.policy_key = 'default';

  return coalesce(_requested_at, now())
       + make_interval(days => greatest(coalesce(_delay_days, 0), 0)::integer);
end;
$$;

comment on function private.compute_payout_target_release_at(text, timestamptz) is
  'Momento de liberacao do payout: requested_at + atraso configuravel por velocidade em financial_fee_policy.metadata (payout_release_delay_days_<speed>); sem configuracao, sem retencao extra — a disponibilidade real ja e governada por settlement_entries.available_at. Criada no lote 0300 (decisao D-100).';
