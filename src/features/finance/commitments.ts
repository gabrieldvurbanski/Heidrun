/**
 * "Comprometido": gastos que AINDA VÃO SAIR num mês (pela data de cobrança).
 * O reservatório desconta isso do orçamento, para mostrar o que realmente sobra.
 *
 * Duas fontes:
 *  1. contas fixas que ainda não foram lançadas (o app lança no dia);
 *  2. lançamentos já criados com cobrança no futuro (parcelas, compras no cartão, agendados).
 */
import type { CreditCard, RecurringRule, Transaction } from '@/lib/database.types';
import { monthEnd, monthStart } from '@/lib/dates';
import { chargeDate, occurrenceIn } from './cards';

type Rule = Pick<
  RecurringRule,
  'id' | 'type' | 'amount_cents' | 'description' | 'day_of_month' | 'business_day' | 'credit_card_id' | 'starts_on' | 'ends_on' | 'generated_through'
>;
type Item = Pick<Transaction, 'type' | 'amount_cents' | 'charged_on' | 'description' | 'installment_group_id' | 'credit_card_id'>;
type Cards = Map<string, Pick<CreditCard, 'closing_day' | 'due_day'>>;

export type Upcoming = { description: string; amountCents: number; date: string; source: 'fixed' | 'installment' | 'card' | 'scheduled' };

/** Contas fixas (gastos) que ainda vão acontecer, com a data em que o dinheiro sai, entre `from` e `to`. */
function pendingRuleCharges(rules: Rule[], cards: Cards, todayISO: string, from: string, to: string): Upcoming[] {
  const result: Upcoming[] = [];
  // Ocorrências deste mês e do próximo (uma compra no cartão pode ser cobrada no mês seguinte).
  const months = [monthStart(todayISO), monthStart(todayISO, 1), monthStart(todayISO, 2)];
  for (const rule of rules) {
    if (rule.type !== 'expense') continue;
    for (const month of months) {
      const occurs = occurrenceIn(rule, month);
      if (occurs <= todayISO) continue; // já aconteceu (e o app já lançou)
      if (occurs < rule.starts_on) continue;
      if (rule.ends_on && occurs > rule.ends_on) continue;
      if (rule.generated_through && occurs <= rule.generated_through) continue;
      const charged = chargeDate(occurs, rule.credit_card_id ? cards.get(rule.credit_card_id) : null);
      if (charged >= from && charged <= to) {
        result.push({ description: rule.description, amountCents: rule.amount_cents, date: charged, source: 'fixed' });
      }
    }
  }
  return result;
}

/** O que ainda vai sair NESTE mês: contas fixas a vencer + lançamentos com cobrança futura no mês. */
export function upcomingThisMonth(rules: Rule[], monthItems: Item[], todayISO: string, cards: Cards = new Map()): Upcoming[] {
  const end = monthEnd(todayISO);
  const scheduled: Upcoming[] = monthItems
    .filter((item) => item.type === 'expense' && item.charged_on > todayISO && item.charged_on <= end)
    .map((item) => ({
      description: item.description ?? 'Lançamento agendado',
      amountCents: item.amount_cents,
      date: item.charged_on,
      source: item.installment_group_id ? 'installment' : item.credit_card_id ? 'card' : 'scheduled',
    }));
  const tomorrowOrLater = todayISO < end ? todayISO : end;
  return [...pendingRuleCharges(rules, cards, todayISO, tomorrowOrLater, end).filter((u) => u.date > todayISO), ...scheduled].sort(
    (a, b) => (a.date < b.date ? -1 : 1),
  );
}

/**
 * O que já está comprometido no PRÓXIMO mês: contas fixas que vão sair lá
 * + lançamentos (parcelas, compras no cartão) com cobrança no próximo mês.
 */
export function nextMonthCommitments(
  rules: Rule[],
  futureItems: Pick<Transaction, 'amount_cents' | 'charged_on'>[],
  todayISO: string,
  cards: Cards = new Map(),
): number {
  const start = monthStart(todayISO, 1);
  const end = monthEnd(start);
  const fromRules = pendingRuleCharges(rules, cards, todayISO, start, end).reduce((sum, u) => sum + u.amountCents, 0);
  const fromItems = futureItems
    .filter((item) => item.charged_on >= start && item.charged_on <= end)
    .reduce((sum, item) => sum + item.amount_cents, 0);
  return fromRules + fromItems;
}

/** Ajudante para montar o mapa de cartões a partir da lista. */
export function cardsById(cards: Pick<CreditCard, 'id' | 'closing_day' | 'due_day'>[] | null | undefined): Cards {
  return new Map((cards ?? []).map((card) => [card.id, card]));
}
