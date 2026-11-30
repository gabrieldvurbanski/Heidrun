/**
 * Dinheiro é sempre guardado em CENTAVOS (número inteiro).
 * Ex.: R$ 12,50 -> 1250. Assim evitamos erros como 0.1 + 0.2 = 0.30000000000000004.
 */

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Maior valor aceito num lançamento: R$ 1 bilhão (mesmo limite do banco). */
export const MAX_AMOUNT_CENTS = 100_000_000_000;

const brlWhole = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

/** Valor arredondado em reais, para textos: 348290 -> "R$ 3.483". */
export function formatBRLWhole(cents: number): string {
  return brlWhole.format(Math.round(cents / 100));
}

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

/**
 * Campo de valor "estilo caixa eletrônico": a pessoa só digita números
 * e eles entram pela direita. "1250" -> 1250 centavos (R$ 12,50).
 */
export function centsFromDigits(text: string): number {
  const digits = text.replace(/\D/g, '').replace(/^0+/, '').slice(0, 12);
  return digits ? Math.min(Number(digits), MAX_AMOUNT_CENTS) : 0;
}
