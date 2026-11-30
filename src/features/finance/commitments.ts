/**
 * "Comprometido": o que AINDA VAI VENCER neste mês.
 * O reservatório desconta isso do orçamento, para mostrar o que realmente sobra.
 */
import type { RecurringRule, Transaction } from '@/lib/database.types';
import { dayOfMonthIn, monthEnd, monthStart } from '@/lib/dates';

type Rule = Pick<RecurringRule, 'id' | 'type' | 'amount_cents' | 'description' | 'day_of_month' | 'starts_on' | 'ends_on' | 'generated_through'>;
type Item = Pick<Transaction, 'type' | 'amount_cents' | 'occurred_on' | 'description' | 'installment_group_id'>;

export type Upcoming = { description: string; amountCents: number; date: string; source: 'fixed' | 'installment' | 'scheduled' };

/** Data em que a conta fixa vence neste mês, se ela ainda vai vencer (senão, null). */
export function nextDueThisMonth(rule: Rule, todayISO: string): string | null {
  const due = dayOfMonthIn(rule.day_of_month, monthStart(todayISO));
  if (due <= todayISO) return null; // já venceu (e já foi lançada)
  if (due < rule.starts_on) return null;
  if (rule.ends_on && due > rule.ends_on) return null;
  if (rule.generated_through && due <= rule.generated_through) return null;
  return due;
}

/** Gastos que ainda vão cair neste mês: contas fixas a vencer + lançamentos futuros (ex.: parcelas). */
export function upcomingThisMonth(rules: Rule[], monthItems: Item[], todayISO: string): Upcoming[] {
  const end = monthEnd(todayISO);
  const fromRules: Upcoming[] = rules
    .filter((rule) => rule.type === 'expense')
    .map((rule) => ({ rule, due: nextDueThisMonth(rule, todayISO) }))
    .filter((entry): entry is { rule: Rule; due: string } => entry.due !== null)
    .map(({ rule, due }) => ({ description: rule.description, amountCents: rule.amount_cents, date: due, source: 'fixed' }));

  const scheduled: Upcoming[] = monthItems
    .filter((item) => item.type === 'expense' && item.occurred_on > todayISO && item.occurred_on <= end)
    .map((item) => ({
      description: item.description ?? 'Lançamento agendado',
      amountCents: item.amount_cents,
      date: item.occurred_on,
      source: item.installment_group_id ? 'installment' : 'scheduled',
    }));

  return [...fromRules, ...scheduled].sort((a, b) => (a.date < b.date ? -1 : 1));
}

/**
 * O que já está comprometido no PRÓXIMO mês: contas fixas que vão vencer lá
 * + parcelas com data no próximo mês. Usado perto do fim do mês, para não haver surpresa.
 */
export function nextMonthCommitments(
  rules: Rule[],
  futureItems: Pick<Transaction, 'amount_cents' | 'occurred_on'>[],
  todayISO: string,
): number {
  const start = monthStart(todayISO, 1);
  const end = monthEnd(start);
  const fromRules = rules
    .filter((rule) => rule.type === 'expense')
    .filter((rule) => {
      const due = dayOfMonthIn(rule.day_of_month, start);
      return due >= rule.starts_on && (!rule.ends_on || due <= rule.ends_on);
    })
    .reduce((sum, rule) => sum + rule.amount_cents, 0);
  const fromItems = futureItems
    .filter((item) => item.occurred_on >= start && item.occurred_on <= end)
    .reduce((sum, item) => sum + item.amount_cents, 0);
  return fromRules + fromItems;
}
