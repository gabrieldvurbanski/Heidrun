import { describe, expect, it } from 'vitest';

import { nextMonthCommitments, upcomingThisMonth } from './commitments';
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
  const rule = {
    id: 'r', type: 'expense' as const, amount_cents: 165000, description: 'Aluguel', day_of_month: 25, business_day: null,
    credit_card_id: null, starts_on: '2026-01-01', ends_on: null, generated_through: '2026-11-18',
  };
  const item = (amount: number, charged: string, extra: Record<string, unknown> = {}) => ({
    type: 'expense' as const, amount_cents: amount, charged_on: charged, description: 'x', installment_group_id: null, credit_card_id: null, ...extra,
  });

  it('conta fixa que vence depois de hoje entra; a que já venceu não', () => {
    expect(upcomingThisMonth([rule], [], '2026-11-18').map((u) => u.date)).toEqual(['2026-11-25']);
    expect(upcomingThisMonth([{ ...rule, day_of_month: 5 }], [], '2026-11-18')).toEqual([]);
  });
  it('respeita início, fim e dia 31 em mês curto', () => {
    expect(upcomingThisMonth([{ ...rule, starts_on: '2026-12-01' }], [], '2026-11-18')).toEqual([]);
    expect(upcomingThisMonth([{ ...rule, ends_on: '2026-11-20' }], [], '2026-11-18')).toEqual([]);
    expect(upcomingThisMonth([{ ...rule, day_of_month: 31 }], [], '2026-11-18').map((u) => u.date)).toEqual(['2026-11-30']);
  });
  it('soma lançamentos com cobrança futura no mês (parcela, cartão), não entradas nem meses seguintes', () => {
    const items = [
      item(45900, '2026-11-28', { installment_group_id: 'g' }),
      item(45900, '2026-12-28', { installment_group_id: 'g' }),
      item(12000, '2026-11-25', { credit_card_id: 'nubank' }),
      { ...item(999, '2026-11-29'), type: 'income' as const },
      item(1000, '2026-11-10'),
    ];
    expect(upcomingThisMonth([rule], items, '2026-11-18').map((u) => [u.amountCents, u.source])).toEqual([
      [165000, 'fixed'], [12000, 'card'], [45900, 'installment'],
    ]);
  });
  it('assinatura no cartão: sai na fatura, não no dia da assinatura', () => {
    const cards = new Map([['nubank', { closing_day: 25, due_day: 5 }]]);
    const streaming = { ...rule, description: 'Streaming', amount_cents: 5590, day_of_month: 20, credit_card_id: 'nubank' };
    // dia 20/11 no cartão -> fatura de 05/12: não pesa em novembro, pesa em dezembro
    expect(upcomingThisMonth([streaming], [], '2026-11-18', cards)).toEqual([]);
    // a de 20/11 sai na fatura de 05/12 (dezembro); a de 20/12 só sai em 05/01 (janeiro)
    expect(nextMonthCommitments([streaming], [], '2026-11-18', cards)).toBe(5590);
  });
});

describe('comprometido no próximo mês', () => {
  const aluguel = {
    id: 'r', type: 'expense' as const, amount_cents: 165000, description: 'Aluguel', day_of_month: 5, business_day: null,
    credit_card_id: null, starts_on: '2026-01-01', ends_on: null, generated_through: '2026-11-30',
  };
  it('soma contas fixas de dezembro e parcelas de dezembro (não as de janeiro)', () => {
    const future = [{ amount_cents: 33333, charged_on: '2026-12-30' }, { amount_cents: 33333, charged_on: '2027-01-30' }];
    expect(nextMonthCommitments([aluguel], future, '2026-11-30')).toBe(165000 + 33333);
  });
  it('ignora contas fixas que já pararam ou entradas', () => {
    expect(nextMonthCommitments([{ ...aluguel, ends_on: '2026-11-30' }, { ...aluguel, type: 'income' as const }], [], '2026-11-30')).toBe(0);
  });
});
