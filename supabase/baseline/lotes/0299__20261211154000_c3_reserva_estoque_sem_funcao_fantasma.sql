-- Lote C3 (Programa Perfeicao, Ciclo 3) — remove a chamada a
-- private.reserve_product_inventory(...) de
-- private.reserve_product_inventory_from_order_item().
--
-- Varredura sistematica do baseline (Ciclo 3, rodada 15:36 de 11/12/2026;
-- guardiao permanente em tools/check-migration-safety.mjs) provou que so
-- restavam TRES funcoes chamadas e nunca definidas em todo o baseline —
-- a mesma classe dos defeitos 0294/0295:
--   1. private.reserve_product_inventory (lotes 0214/0232) — ESTE lote;
--   2. public.backend_quote_store_payout (lote 0223) — lote 0300;
--   3. private.compute_payout_target_release_at (lote 0223) — lote 0300.
--
-- Por que remover a chamada em vez de criar a funcao:
--   * NENHUMA fundacao (baseline ou migrations originais) definiu
--     reserve_product_inventory: nao ha tabela de reservas, nenhuma coluna
--     de estoque e decrementada em lugar algum do sistema e a funcao irma
--     de liberacao (release_inventory_on_terminal_order) tambem nunca
--     existiu. Criar a funcao seria inventar semantica de estoque.
--   * O controle de estoque REAL e vigente ja mora nas duas validacoes
--     desta funcao de gatilho (disponibilidade de runtime, que inclui
--     stock_quantity <= 0 -> indisponivel, lote 0214; e o teto
--     max_quantity por pedido) — ambas preservadas intactas abaixo.
--   * No baseline o gatilho trg_shark_reserve_product_inventory NAO esta
--     anexado (o lote 0067 reconciliado nao o recriou), entao hoje a
--     funcao nem executa; mas se um lote futuro o reanexar, TODA insercao
--     de item de pedido passaria a falhar com 42883. Este lote fecha a
--     armadilha na raiz, sem mudar nenhum comportamento vigente.
--
-- Corpo identico ao do lote 0232 (definicao vigente), menos a linha do
-- perform fantasma.

create or replace function private.reserve_product_inventory_from_order_item()
returns trigger
language plpgsql
security definer
set search_path to 'public','private','pg_temp'
as $$
declare
  _max_quantity integer;
  _existing_quantity numeric;
begin
  if new.product_id is null then return new; end if;

  if not private.product_runtime_available(new.store_id,new.product_id,now()) then
    raise exception 'PRODUCT_RUNTIME_UNAVAILABLE' using errcode='P0001';
  end if;

  select p.max_quantity into _max_quantity
    from public.products p
   where p.id=new.product_id and p.store_id=new.store_id and not p.is_archived;

  if _max_quantity is not null then
    select coalesce(sum(i.quantity),0)
      into _existing_quantity
      from public.order_items i
     where i.store_id=new.store_id
       and i.order_id=new.order_id
       and i.product_id=new.product_id;

    if _existing_quantity + new.quantity > _max_quantity then
      raise exception 'PRODUCT_MAX_QUANTITY_EXCEEDED' using errcode='P0001';
    end if;
  end if;

  return new;
end;
$$;

comment on function private.reserve_product_inventory_from_order_item() is
  'Valida disponibilidade de runtime e teto max_quantity por pedido na insercao do item. A chamada a private.reserve_product_inventory (nunca definida em nenhuma fundacao) foi removida no lote 0299 — o controle de estoque vigente e o de disponibilidade (stock_quantity) + teto por pedido.';
