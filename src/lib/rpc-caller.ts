/**
 * Chamada de função de banco tipada de forma tolerante.
 *
 * Os tipos gerados do banco podem ficar atrás das funções realmente publicadas.
 * Este utilitário mantém a chamada segura em runtime (nome + argumentos
 * explícitos) sem travar o build quando os tipos gerados ainda não conhecem a
 * função. A autorização continua no banco.
 */
export type DbRpcResult = { data: unknown; error: { message?: string } | null };

export type DbRpcCaller = (fn: string, args?: Record<string, unknown>) => Promise<DbRpcResult>;

export function dbRpc(client: { rpc: unknown }): DbRpcCaller {
  // bind obrigatório: `rpc` do supabase-js usa `this.rest`; extrair o método
  // sem amarrar quebra TODA chamada com "Cannot read properties of undefined
  // (reading 'rest')" (segundo defeito do P0 do Ciclo 2 — o primeiro, da
  // chave, mascarava este nas server functions).
  return (client.rpc as (fn: string, args?: Record<string, unknown>) => Promise<DbRpcResult>).bind(
    client,
  ) as unknown as DbRpcCaller;
}
