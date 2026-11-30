/**
 * Regras de cartão de crédito (iguais às do banco, em supabase/migrations).
 */
import type { CreditCard, RecurringRule } from '@/lib/database.types';
import { dayOfMonthIn, monthStart, nthBusinessDay } from '@/lib/dates';

export const MAX_CARDS = 7;

type CardDays = Pick<CreditCard, 'closing_day' | 'due_day'>;

/**
 * Quando o dinheiro de uma compra no cartão sai: o vencimento da fatura em que ela entra.
 * Compra ANTES do dia de fechamento -> fatura que fecha neste mês;
 * compra NO dia do fechamento ou depois -> fatura seguinte ("melhor dia de compra").
 */
export function cardChargeDate(purchaseISO: string, card: CardDays): string {
  const closingThisMonth = dayOfMonthIn(card.closing_day, monthStart(purchaseISO));
  const closing = purchaseISO < closingThisMonth ? closingThisMonth : dayOfMonthIn(card.closing_day, monthStart(purchaseISO, 1));
  const dueSameMonth = dayOfMonthIn(card.due_day, monthStart(closing));
  return dueSameMonth > closing ? dueSameMonth : dayOfMonthIn(card.due_day, monthStart(closing, 1));
}

/** Data de cobrança de qualquer lançamento: com cartão, a fatura; sem cartão, o próprio dia. */
export function chargeDate(occurredISO: string, card: CardDays | null | undefined): string {
  return card ? cardChargeDate(occurredISO, card) : occurredISO;
}

/** Dia em que uma conta fixa/recebimento acontece num mês (dia fixo ou N-ésimo dia útil). */
export function occurrenceIn(rule: Pick<RecurringRule, 'day_of_month' | 'business_day'>, monthISO: string): string {
  return rule.business_day ? nthBusinessDay(rule.business_day, monthISO) : dayOfMonthIn(rule.day_of_month ?? 1, monthISO);
}

/** Descrição curta de quando acontece: "Todo dia 20" ou "5º dia útil". */
export function describeSchedule(rule: Pick<RecurringRule, 'day_of_month' | 'business_day'>): string {
  return rule.business_day ? `${rule.business_day}º dia útil` : `Todo dia ${rule.day_of_month}`;
}
