import { describe, expect, it } from 'vitest';

import { categoryLimitProgress, previewWithExpense, suggestedLimitCents } from './category-limits';

const spend = (cents: number, charged_on: string, category_id = 'merc') => ({ type: 'expense' as const, amount_cents: cents, charged_on, category_id });

const categories = [
  { id: 'merc', name: 'Mercado', type: 'expense' as const, monthly_limit_cents: 80000 },
  { id: 'lazer', name: 'Lazer', type: 'expense' as const, monthly_limit_cents: 30000 },
  { id: 'casa', name: 'Moradia', type: 'expense' as const, monthly_limit_cents: null },
  { id: 'sal', name: 'Salário', type: 'income' as const, monthly_limit_cents: 999 }, // nunca deveria ter, mas se tiver, ignora
];

describe('categoryLimitProgress', () => {
  it('só categorias de gasto com limite, da mais apertada para a mais folgada', () => {
    const items = [spend(40000, '2026-11-03'), spend(31000, '2026-11-10', 'lazer'), spend(50000, '2026-11-05', 'casa'), spend(99999, '2026-10-30')];
    const result = categoryLimitProgress(items, categories, '2026-11-20');
    expect(result.map((r) => [r.name, r.spentCents, r.status])).toEqual([
      ['Lazer', 31000, 'estourou'],
      ['Mercado', 40000, 'ok'],
    ]);
    expect(result[0].remainingCents).toBe(0);
    expect(result[1]).toMatchObject({ remainingCents: 40000, ratio: 0.5 });
  });

  it('passou de 80%: atenção', () => {
    expect(categoryLimitProgress([spend(64000, '2026-11-25')], categories, '2026-11-28').find((r) => r.name === 'Mercado')?.status).toBe('atencao');
  });

  it('o agendado para o fim do mês já conta como comprometido', () => {
    const [mercado] = categoryLimitProgress([spend(10000, '2026-11-02'), spend(75000, '2026-11-28')], categories.slice(0, 1), '2026-11-10');
    expect(mercado).toMatchObject({ spentCents: 85000, status: 'estourou' });
  });

  it('ritmo: gastou pouco ainda, mas no ritmo atual passa do limite (só depois do 5º dia)', () => {
    // 10 dias, R$ 400 -> R$ 1.200 no mês de 30 dias, acima de R$ 800.
    const [mercado] = categoryLimitProgress([spend(40000, '2026-11-05')], categories.slice(0, 1), '2026-11-10');
    expect(mercado).toMatchObject({ ratio: 0.5, projectedCents: 120000, status: 'atencao' });
    // No 3º dia é cedo demais para cobrar pelo ritmo.
    expect(categoryLimitProgress([spend(20000, '2026-11-02')], categories.slice(0, 1), '2026-11-03')[0].status).toBe('ok');
  });
});

describe('suggestedLimitCents', () => {
  it('média dos meses anteriores com gasto, arredondada para cima em R$ 10', () => {
    const items = [spend(70000, '2026-10-10'), spend(75150, '2026-09-10'), spend(1, '2026-11-10'), spend(50000, '2026-05-01')];
    expect(suggestedLimitCents(items, 'merc', '2026-11-20')).toBe(73000); // (700 + 751,50) / 2 = 725,75 -> 730
    expect(suggestedLimitCents(items, 'lazer', '2026-11-20')).toBeNull();
  });
});

describe('previewWithExpense', () => {
  it('mostra como fica o limite com o gasto novo', () => {
    expect(previewWithExpense(80000, 60000, 5000)).toMatchObject({ afterCents: 65000, status: 'atencao', overCents: 0 });
    expect(previewWithExpense(80000, 60000, 30000)).toMatchObject({ afterCents: 90000, status: 'estourou', overCents: 10000 });
    expect(previewWithExpense(80000, 10000, 5000).status).toBe('ok');
    expect(previewWithExpense(80000, 75000, 5000).status).toBe('atencao'); // bater exatamente o limite não é estourar
  });
});
