/**
 * MODO SIMPLES: os números da tela inicial. Funções PURAS (testadas em simple.test.ts).
 *
 * Aqui o gasto conta NO DIA DA COMPRA (occurred_on), inclusive no cartão: é como a pessoa pensa
 * ("gastei hoje"). A fatura do cartão aparece à parte, em "Contas a pagar" (bills.ts).
 */
import { occurrenceIn } from '@/features/finance/cards';
import type { Category, RecurringRule, Transaction } from '@/lib/database.types';
import { monthEnd, monthStart } from '@/lib/dates';

type Item = Pick<Transaction, 'type' | 'amount_cents' | 'occurred_on' | 'category_id'>;
type Rule = Pick<RecurringRule, 'type' | 'amount_cents' | 'day_of_month' | 'business_day' | 'starts_on' | 'ends_on' | 'generated_through'>;

const expenses = (items: Item[], from: string, to: string) =>
  items.filter((t) => t.type === 'expense' && t.occurred_on >= from && t.occurred_on <= to);
const sum = (items: Item[]) => items.reduce((total, t) => total + t.amount_cents, 0);

/** Quanto já foi gasto neste mês até hoje (pela data da compra). */
export function spentThisMonth(items: Item[], today: string): number {
  return sum(expenses(items, monthStart(today), today));
}

/** Ocorrências de uma conta fixa (gasto) que ainda vão acontecer entre `from` e `to` e o app ainda não lançou. */
function pendingRuleOccurrences(rules: Rule[], today: string, from: string, to: string): number {
  let total = 0;
  for (const rule of rules) {
    if (rule.type !== 'expense') continue;
    for (const month of [monthStart(from), monthStart(from, 1)]) {
      const occurs = occurrenceIn(rule, month);
      if (occurs <= today || occurs < from || occurs > to) continue;
      if (occurs < rule.starts_on || (rule.ends_on && occurs > rule.ends_on)) continue;
      if (rule.generated_through && occurs <= rule.generated_through) continue; // já lançada (vira um Item)
      total += rule.amount_cents;
    }
  }
  return total;
}

/**
 * O que ainda vai ser gasto: no resto deste mês e no próximo mês.
 * = contas fixas que ainda vão acontecer + lançamentos já marcados para depois de hoje (parcelas, agendados).
 */
export function upcomingSpending(rules: Rule[], items: Item[], today: string): { thisMonthCents: number; nextMonthCents: number } {
  const end = monthEnd(today);
  const nextStart = monthStart(today, 1);
  const nextEnd = monthEnd(nextStart);
  return {
    // Lançamentos com data DEPOIS de hoje, ainda neste mês.
    thisMonthCents: sum(expenses(items, today, end).filter((t) => t.occurred_on > today)) + pendingRuleOccurrences(rules, today, monthStart(today), end),
    nextMonthCents: sum(expenses(items, nextStart, nextEnd)) + pendingRuleOccurrences(rules, today, nextStart, nextEnd),
  };
}

export type CategorySpend = { id: string | null; name: string; cents: number };

/** "Para onde foi": as categorias em que mais gastou neste mês (até hoje), da maior para a menor. */
export function topCategories(items: Item[], categories: Pick<Category, 'id' | 'name'>[], today: string, max = 5) {
  const totals = new Map<string | null, number>();
  for (const t of expenses(items, monthStart(today), today)) totals.set(t.category_id, (totals.get(t.category_id) ?? 0) + t.amount_cents);
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const ranked: CategorySpend[] = [...totals.entries()]
    .map(([id, cents]) => ({ id, name: (id && names.get(id)) || 'Sem categoria', cents }))
    .sort((a, b) => b.cents - a.cents);
  const top = ranked.slice(0, max);
  const othersCents = ranked.slice(max).reduce((total, c) => total + c.cents, 0);
  return { top, othersCents, totalCents: ranked.reduce((total, c) => total + c.cents, 0) };
}
