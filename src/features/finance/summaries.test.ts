import { describe, expect, it } from 'vitest';

import { categorySlices, inRange, spendingHistory, totals } from './summaries';

const tx = (type: 'income' | 'expense', amount: number, date: string, category: string | null = null) => ({
  type,
  amount_cents: amount,
  occurred_on: date,
  category_id: category,
});

describe('totals', () => {
  it('separa entradas e saídas', () => {
    expect(totals([tx('income', 1000, '2026-11-01'), tx('expense', 300, '2026-11-02'), tx('expense', 200, '2026-11-03')])).toEqual({
      incomeCents: 1000,
      expenseCents: 500,
    });
  });
  it('lista vazia dá zero', () => {
    expect(totals([])).toEqual({ incomeCents: 0, expenseCents: 0 });
  });
});

describe('inRange', () => {
  it('inclui as duas pontas', () => {
    const items = [tx('expense', 1, '2026-10-31'), tx('expense', 2, '2026-11-01'), tx('expense', 3, '2026-11-30'), tx('expense', 4, '2026-12-01')];
    expect(inRange(items, '2026-11-01', '2026-11-30').map((i) => i.amount_cents)).toEqual([2, 3]);
  });
});

describe('spendingHistory', () => {
  it('soma só os gastos de cada mês, terminando no mês atual', () => {
    const items = [
      tx('expense', 500, '2026-06-10'),
      tx('expense', 100, '2026-10-31'),
      tx('income', 9999, '2026-10-15'),
      tx('expense', 250, '2026-11-01'),
      tx('expense', 50, '2026-11-18'),
    ];
    const history = spendingHistory(items, '2026-11-18');
    expect(history.map((m) => m.amountCents)).toEqual([500, 0, 0, 0, 100, 300]);
    expect(history.map((m) => m.label)).toEqual(['jun', 'jul', 'ago', 'set', 'out', 'nov']);
  });
  it('atravessa a virada do ano', () => {
    const history = spendingHistory([tx('expense', 10, '2025-12-05')], '2026-02-10', 3);
    expect(history.map((m) => m.monthISO)).toEqual(['2025-12-01', '2026-01-01', '2026-02-01']);
    expect(history[0].amountCents).toBe(10);
  });
});

describe('categorySlices', () => {
  const categories = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, name: id.toUpperCase() }));

  it('as 4 maiores DO PERÍODO ganham fatia própria; o resto vira "Outros" (cor neutra)', () => {
    const items = [
      tx('expense', 600, '2026-11-01', 'a'),
      tx('expense', 500, '2026-11-01', 'b'),
      tx('expense', 400, '2026-11-01', 'c'),
      tx('expense', 300, '2026-11-01', 'd'),
      tx('expense', 200, '2026-11-01', 'e'),
      tx('expense', 100, '2026-11-01', 'f'),
      tx('expense', 50, '2026-11-01', null),
      tx('income', 9999, '2026-11-01', 'a'),
    ];
    expect(categorySlices(items, categories).map((s) => [s.name, s.amountCents, s.colorIndex])).toEqual([
      ['A', 600, 0],
      ['B', 500, 1],
      ['C', 400, 2],
      ['D', 300, 3],
      ['Outros', 350, -1],
    ]);
  });

  it('o maior gasto do mês nunca some dentro de "Outros"', () => {
    const month = [tx('expense', 165000, '2026-11-03', 'e'), tx('expense', 100, '2026-11-04', 'a')];
    expect(categorySlices(month, categories)[0]).toMatchObject({ key: 'e', amountCents: 165000 });
  });

  it('ao trocar Mês → Ano, quem aparece nos dois mantém a cor', () => {
    const month = [tx('expense', 900, '2026-11-01', 'b'), tx('expense', 100, '2026-11-02', 'a')];
    const year = [...month, tx('expense', 9000, '2026-03-01', 'c'), tx('expense', 5000, '2026-04-01', 'a')];
    const monthSlices = categorySlices(month, categories);
    const yearSlices = categorySlices(year, categories, {
      preferredColors: new Map(monthSlices.map((s) => [s.key, s.colorIndex])),
    });
    const color = (slices: typeof monthSlices, key: string) => slices.find((s) => s.key === key)?.colorIndex;
    expect(color(yearSlices, 'a')).toBe(color(monthSlices, 'a'));
    expect(color(yearSlices, 'b')).toBe(color(monthSlices, 'b'));
    expect(color(yearSlices, 'c')).not.toBe(color(yearSlices, 'a')); // nova categoria pega cor livre
    expect(new Set(yearSlices.map((s) => s.colorIndex)).size).toBe(yearSlices.length); // sem cores repetidas
  });

  it('sem gastos, sem fatias', () => {
    expect(categorySlices([], categories)).toEqual([]);
  });
});
