import { describe, expect, it } from 'vitest';

import { nextDueThisMonth, nextMonthCommitments, upcomingThisMonth } from './commitments';
import { splitInstallments } from './installments';

describe('splitInstallments', () => {
  it('divide e joga os centavos que sobram na 1ª parcela', () => {
    const parts = splitInstallments(100000, 3, '2026-11-30');
    expect(parts.map((p) => p.amountCents)).toEqual([33334, 33333, 33333]);
    expect(parts.reduce((sum, p) => sum + p.amountCents, 0)).toBe(100000);
  });
  it('mantém o dia e ajusta o fim de mês (31/01 -> 28/02 -> 31/03)', () => {
    expect(splitInstallments(300, 3, '2027-01-31').map((p) => p.date)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31']);
  });
  it('numera as parcelas a partir de 1', () => {
    expect(splitInstallments(200, 2, '2026-11-10').map((p) => p.number)).toEqual([1, 2]);
  });
});

describe('comprometido do mês', () => {
  const rule = { id: 'r', type: 'expense' as const, amount_cents: 165000, description: 'Aluguel', day_of_month: 25, starts_on: '2026-01-01', ends_on: null, generated_through: '2026-11-18' };

  it('conta fixa que vence depois de hoje entra; a que já venceu não', () => {
    expect(nextDueThisMonth(rule, '2026-11-18')).toBe('2026-11-25');
    expect(nextDueThisMonth({ ...rule, day_of_month: 5 }, '2026-11-18')).toBeNull();
  });
  it('respeita início, fim e dia 31 em mês curto', () => {
    expect(nextDueThisMonth({ ...rule, starts_on: '2026-12-01' }, '2026-11-18')).toBeNull();
    expect(nextDueThisMonth({ ...rule, ends_on: '2026-11-20' }, '2026-11-18')).toBeNull();
    expect(nextDueThisMonth({ ...rule, day_of_month: 31 }, '2026-11-18')).toBe('2026-11-30');
  });
  it('soma contas fixas a vencer e parcelas futuras do mês (não entradas, não meses seguintes)', () => {
    const items = [
      { type: 'expense' as const, amount_cents: 45900, occurred_on: '2026-11-28', description: 'Notebook (2/10)', installment_group_id: 'g' },
      { type: 'expense' as const, amount_cents: 45900, occurred_on: '2026-12-28', description: 'Notebook (3/10)', installment_group_id: 'g' },
      { type: 'income' as const, amount_cents: 999, occurred_on: '2026-11-29', description: 'Pix', installment_group_id: null },
      { type: 'expense' as const, amount_cents: 1000, occurred_on: '2026-11-10', description: 'Passado', installment_group_id: null },
    ];
    const upcoming = upcomingThisMonth([rule], items, '2026-11-18');
    expect(upcoming.map((u) => [u.description, u.amountCents, u.source])).toEqual([
      ['Aluguel', 165000, 'fixed'],
      ['Notebook (2/10)', 45900, 'installment'],
    ]);
  });
});


describe('comprometido no próximo mês', () => {
  const aluguel = { id: 'r', type: 'expense' as const, amount_cents: 165000, description: 'Aluguel', day_of_month: 5, starts_on: '2026-01-01', ends_on: null, generated_through: '2026-11-30' };
  it('soma contas fixas de dezembro e parcelas de dezembro (não as de janeiro)', () => {
    const future = [
      { amount_cents: 33333, occurred_on: '2026-12-30' },
      { amount_cents: 33333, occurred_on: '2027-01-30' },
    ];
    expect(nextMonthCommitments([aluguel], future, '2026-11-30')).toBe(165000 + 33333);
  });
  it('ignora contas fixas que já pararam ou entradas', () => {
    const parada = { ...aluguel, ends_on: '2026-11-30' };
    const salario = { ...aluguel, type: 'income' as const };
    expect(nextMonthCommitments([parada, salario], [], '2026-11-30')).toBe(0);
  });
});
