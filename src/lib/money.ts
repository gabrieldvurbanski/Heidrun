/**
 * Dinheiro é sempre guardado em CENTAVOS (número inteiro).
 * Ex.: R$ 12,50 -> 1250. Assim evitamos erros como 0.1 + 0.2 = 0.30000000000000004.
 */

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** 348290 -> "R$ 3.482,90" */
export function formatBRL(cents: number): string {
  return brl.format(cents / 100);
}

/** Separa reais e centavos para exibir o número grande com centavos menores. */
export function splitBRL(cents: number): { main: string; decimals: string } {
  const formatted = formatBRL(cents); // "R$ 3.482,90"
  const commaIndex = formatted.lastIndexOf(',');
  return { main: formatted.slice(0, commaIndex), decimals: formatted.slice(commaIndex) };
}

/** 0.234 -> "23%" */
export function formatPercent(ratio: number): string {
  return `${Math.round(ratio * 100)}%`;
}
