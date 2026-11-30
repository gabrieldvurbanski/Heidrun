/**
 * "O mês passado fechou no azul?" Função PURA (testada em month-green.test.ts).
 * Azul = entrou mais dinheiro do que saiu, pela data de cobrança (fatura conta no mês em que vence).
 */
import { inRange, totals } from '@/features/finance/summaries';
import type { Transaction } from '@/lib/database.types';
import { formatMonthName, monthEnd, monthStart } from '@/lib/dates';
import { formatBRL } from '@/lib/money';

type Movement = Pick<Transaction, 'type' | 'amount_cents' | 'charged_on' | 'category_id'>;

export type GreenMonth = { monthISO: string; savedCents: number; message: string };

/**
 * Devolve o mês passado, se ele fechou no azul. Só conta quando a pessoa registrou
 * entradas E gastos naquele mês: sem gastos lançados, "sobrou tudo" não seria verdade.
 */
export function closedInTheGreen(items: Movement[], todayISO: string): GreenMonth | null {
  const monthISO = monthStart(todayISO, -1);
  const { incomeCents, expenseCents } = totals(inRange(items, monthISO, monthEnd(monthISO)));
  if (incomeCents <= 0 || expenseCents <= 0 || incomeCents <= expenseCents) return null;
  const savedCents = incomeCents - expenseCents;
  return {
    monthISO,
    savedCents,
    message: `${formatMonthName(monthISO)} fechou no azul: sobraram ${formatBRL(savedCents)}!`,
  };
}
