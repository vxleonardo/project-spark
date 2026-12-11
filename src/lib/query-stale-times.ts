/**
 * Janelas de frescor do TanStack Query por DOMÍNIO de dado (Ciclo 2, lote
 * L2 — antes: um staleTime global único de 30s + literais soltos por tela).
 *
 * A regra de bolso: quanto mais público/estável o dado, maior a janela;
 * dinheiro e operação têm janelas próprias; tempo real de verdade
 * (presença, alertas, detalhe de entrega) NÃO usa estas constantes — segue
 * com seus valores curtos deliberados + refetchInterval onde já existia.
 */

/** Público: vitrine, identidade pública da loja, produto/preço público, landing. */
export const PUBLIC_STALE_MS = 5 * 60_000;

/** Operacional: filas, contadores, cascas logadas — é o padrão global. */
export const OPERATIONAL_STALE_MS = 30_000;

/** Financeiro: billing, apuração, ganhos, readiness de cobrança, config de plataforma. */
export const FINANCIAL_STALE_MS = 60_000;

/**
 * Tempo que uma query inativa fica em cache antes do GC. Explícito (antes
 * era o default implícito da lib) e maior que a maior janela de frescor,
 * pra dado público sobreviver à navegação entre rotas.
 */
export const QUERY_GC_TIME_MS = 10 * 60_000;
