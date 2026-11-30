/**
 * Compras parceladas: divide o total em N parcelas mensais.
 * Os centavos que sobram da divisão vão na 1ª parcela, para a soma bater exatamente.
 */
import { addMonths } from '@/lib/dates';

export type Installment = { number: number; amountCents: number; date: string };

export const MIN_INSTALLMENTS = 2;
export const MAX_INSTALLMENTS = 72;

export function splitInstallments(totalCents: number, count: number, firstDateISO: string): Installment[] {
  const base = Math.floor(totalCents / count);
  const remainder = totalCents - base * count;
  return Array.from({ length: count }, (_, index) => ({
    number: index + 1,
    amountCents: index === 0 ? base + remainder : base,
    date: addMonths(firstDateISO, index),
  }));
}
