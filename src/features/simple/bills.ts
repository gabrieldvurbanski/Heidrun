/**
 * CONTAS A PAGAR: as faturas dos cartões e as contas fixas que vencem nos próximos dias.
 * Função PURA (testada em simple.test.ts).
 */
import { cardChargeDate, chargeDate, occurrenceIn } from '@/features/finance/cards';
import type { CreditCard, RecurringRule, Transaction } from '@/lib/database.types';
import { addDays, monthStart, parseISODate } from '@/lib/dates';

type Card = Pick<CreditCard, 'id' | 'name' | 'closing_day' | 'due_day'>;
type Charge = Pick<Transaction, 'amount_cents' | 'charged_on' | 'credit_card_id'> & Partial<Pick<Transaction, 'type'>>;
type Rule = Pick<
  RecurringRule,
  'id' | 'type' | 'amount_cents' | 'description' | 'day_of_month' | 'business_day' | 'credit_card_id' | 'starts_on' | 'ends_on' | 'generated_through'
>;

export type Bill = {
  key: string;
  kind: 'fatura' | 'conta';
  name: string;
  amountCents: number;
  due: string;
  /** Dias até vencer (0 = hoje). */
  daysLeft: number;
  /** Fatura ainda aberta: compras novas ainda entram nela (o valor vai crescer). */
  open: boolean;
};

const daysBetween = (from: string, to: string) => Math.round((parseISODate(to).getTime() - parseISODate(from).getTime()) / 86_400_000);

type BillsInput = {
  rules: Rule[];
  cards: Card[];
  /** Lançamentos no cartão com cobrança de hoje em diante. */
  cardCharges: Charge[];
  today: string;
  /** Até quantos dias para frente mostrar. */
  horizonDays?: number;
};

export function upcomingBills({ rules, cards, cardCharges, today, horizonDays = 40 }: BillsInput): Bill[] {
  const limit = addDays(today, horizonDays);
  const months = [monthStart(today), monthStart(today, 1), monthStart(today, 2)];
  const bills: Bill[] = [];

  // Faturas: soma do que já está em cada fatura + contas fixas no cartão que ainda vão entrar nela.
  for (const card of cards) {
    const byDue = new Map<string, number>();
    const add = (due: string, cents: number) => byDue.set(due, (byDue.get(due) ?? 0) + cents);
    for (const charge of cardCharges) {
      if (charge.credit_card_id === card.id && charge.type !== 'income' && charge.charged_on >= today) add(charge.charged_on, charge.amount_cents);
    }
    for (const rule of rules) {
      if (rule.type !== 'expense' || rule.credit_card_id !== card.id) continue;
      for (const month of months) {
        const occurs = occurrenceIn(rule, month);
        if (occurs <= today || occurs < rule.starts_on || (rule.ends_on && occurs > rule.ends_on)) continue;
        if (rule.generated_through && occurs <= rule.generated_through) continue;
        add(chargeDate(occurs, card), rule.amount_cents);
      }
    }
    const openDue = cardChargeDate(today, card);
    for (const [due, cents] of byDue) {
      if (due > limit || cents <= 0) continue;
      bills.push({
        key: `fatura:${card.id}:${due}`,
        kind: 'fatura',
        name: `Fatura ${card.name}`,
        amountCents: cents,
        due,
        daysLeft: daysBetween(today, due),
        open: due === openDue,
      });
    }
  }

  // Contas fixas fora do cartão: a próxima vez que cada uma vence (hoje conta).
  for (const rule of rules) {
    if (rule.type !== 'expense' || rule.credit_card_id) continue;
    const next = months
      .map((month) => occurrenceIn(rule, month))
      .find((occurs) => occurs >= today && occurs >= rule.starts_on && (!rule.ends_on || occurs <= rule.ends_on));
    if (!next || next > limit) continue;
    bills.push({
      key: `conta:${rule.id}:${next}`,
      kind: 'conta',
      name: rule.description,
      amountCents: rule.amount_cents,
      due: next,
      daysLeft: daysBetween(today, next),
      open: false,
    });
  }

  return bills.sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name));
}

/** "hoje", "amanhã", "em 5 dias". */
export function dueLabel(daysLeft: number): string {
  if (daysLeft <= 0) return 'vence hoje';
  if (daysLeft === 1) return 'vence amanhã';
  return `vence em ${daysLeft} dias`;
}
