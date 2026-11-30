/**
 * Cálculos do painel a partir da lista de lançamentos.
 * Funções PURAS (sem tela, sem banco): recebem dados, devolvem números.
 * Testadas em summaries.test.ts.
 */
import type { Category, Transaction } from '@/lib/database.types';
import { formatMonthShort, monthEnd, monthStart } from '@/lib/dates';

type Movement = Pick<Transaction, 'type' | 'amount_cents' | 'occurred_on' | 'category_id'>;

/** Lançamentos entre duas datas (inclusive). Datas ISO comparam bem como texto. */
export function inRange<T extends Pick<Transaction, 'occurred_on'>>(items: T[], from: string, to: string): T[] {
  return items.filter((item) => item.occurred_on >= from && item.occurred_on <= to);
}

/** Total de entradas e de saídas de uma lista. */
export function totals(items: Movement[]): { incomeCents: number; expenseCents: number } {
  let incomeCents = 0;
  let expenseCents = 0;
  for (const item of items) {
    if (item.type === 'income') incomeCents += item.amount_cents;
    else expenseCents += item.amount_cents;
  }
  return { incomeCents, expenseCents };
}

export type MonthSpending = { monthISO: string; label: string; amountCents: number };

/** Gastos de cada um dos últimos N meses, terminando no mês de `todayISO`. */
export function spendingHistory(items: Movement[], todayISO: string, months = 6): MonthSpending[] {
  const result: MonthSpending[] = [];
  for (let offset = months - 1; offset >= 0; offset--) {
    const start = monthStart(todayISO, -offset);
    const { expenseCents } = totals(inRange(items, start, monthEnd(start)));
    result.push({ monthISO: start, label: formatMonthShort(start), amountCents: expenseCents });
  }
  return result;
}

export type CategorySlice = {
  key: string;
  name: string;
  amountCents: number;
  /** Posição da cor na paleta de categorias. `-1` = "Outros" (cor neutra). */
  colorIndex: number;
};

export const OTHERS_KEY = 'outros';

/** Soma dos gastos por categoria: { [categoryId | 'sem-categoria']: centavos }. */
function expenseByCategory(items: Movement[]): Map<string, number> {
  const sums = new Map<string, number>();
  for (const item of items) {
    if (item.type !== 'expense') continue;
    const key = item.category_id ?? 'sem-categoria';
    sums.set(key, (sums.get(key) ?? 0) + item.amount_cents);
  }
  return sums;
}

/**
 * Fatias do gráfico "Para onde foi".
 * - As `maxNamed` categorias que mais gastaram NO PERÍODO ganham fatia própria;
 *   o resto (e o que não tem categoria) vira "Outros". Isso mantém o gráfico legível.
 * - `preferredColors` (ex.: as cores do Mês ao montar o Ano) faz a mesma categoria
 *   manter a mesma cor ao trocar de período. Quem não tem preferência pega a primeira cor livre.
 */
export function categorySlices(
  items: Movement[],
  categories: Pick<Category, 'id' | 'name'>[],
  {
    maxNamed = 4,
    paletteSize = 5,
    preferredColors = new Map<string, number>(),
  }: { maxNamed?: number; paletteSize?: number; preferredColors?: Map<string, number> } = {},
): CategorySlice[] {
  const names = new Map(categories.map((category) => [category.id, category.name]));
  const ranked = [...expenseByCategory(items).entries()].sort((a, b) => b[1] - a[1]);
  const named = ranked.filter(([key]) => names.has(key)).slice(0, maxNamed);
  const namedKeys = new Set(named.map(([key]) => key));

  // 1º: quem tem cor preferida e ela está livre, fica com ela.
  const taken = new Set<number>();
  const colorOf = new Map<string, number>();
  for (const [key] of named) {
    const preferred = preferredColors.get(key);
    if (preferred !== undefined && preferred >= 0 && !taken.has(preferred)) {
      colorOf.set(key, preferred);
      taken.add(preferred);
    }
  }
  // 2º: os demais pegam a primeira cor livre, na ordem do ranking.
  for (const [key] of named) {
    if (colorOf.has(key)) continue;
    let color = 0;
    while (taken.has(color) && color < paletteSize - 1) color++;
    colorOf.set(key, color);
    taken.add(color);
  }

  const slices: CategorySlice[] = named.map(([key, cents]) => ({
    key,
    name: names.get(key) ?? 'Categoria',
    amountCents: cents,
    colorIndex: colorOf.get(key) ?? 0,
  }));
  const othersCents = ranked.filter(([key]) => !namedKeys.has(key)).reduce((sum, [, cents]) => sum + cents, 0);
  if (othersCents > 0) slices.push({ key: OTHERS_KEY, name: 'Outros', amountCents: othersCents, colorIndex: -1 });
  return slices;
}
