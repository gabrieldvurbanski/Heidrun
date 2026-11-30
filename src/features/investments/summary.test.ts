import { describe, expect, it } from 'vitest';

import type { Investment, InvestmentMovement } from '@/lib/database.types';
import { balancesById, goalProgress, summarize } from './summary';

let n = 0;
const move = (
  investment_id: string,
  type: InvestmentMovement['type'],
  amount_cents: number,
  occurred_on: string,
): InvestmentMovement => ({
  id: `m${++n}`,
  user_id: 'u',
  investment_id,
  type,
  amount_cents,
  occurred_on,
  note: null,
  created_at: `${occurred_on}T10:00:00Z`,
});
const inv = (id: string, extra: Partial<Investment> = {}): Investment => ({
  id,
  user_id: 'u',
  name: id,
  kind: 'caixinha',
  target_cents: null,
  target_date: null,
  archived_at: null,
  created_at: '2026-01-01',
  ...extra,
});

const movements = [
  move('viagem', 'deposit', 100000, '2026-10-05'),
  move('viagem', 'deposit', 50000, '2026-11-05'),
  move('viagem', 'withdraw', 20000, '2026-11-20'),
  move('cdb', 'opening', 250000, '2026-11-02'),
  move('cdb', 'deposit', 50000, '2026-11-02'),
  move('cdb', 'adjust', 4500, '2026-11-30'),
  move('cdb', 'adjust', -500, '2026-11-30'),
];

describe('balancesById', () => {
  it('soma depósitos, subtrai resgates e aplica ajustes com sinal', () => {
    const balances = balancesById(movements);
    expect(balances.get('viagem')).toBe(130000);
    expect(balances.get('cdb')).toBe(304000);
  });
});

describe('summarize', () => {
  it('total, guardado no mês (sem rendimento) e rendimento', () => {
    const result = summarize([inv('viagem'), inv('cdb')], movements, '2026-11-15');
    expect(result.totalCents).toBe(434000);
    // novembro: +50.000 − 20.000 + 50.000 (saldo inicial e rendimento não são "guardados no mês")
    expect(result.savedInMonthCents).toBe(80000);
    expect(result.yieldCents).toBe(4000);
  });
  it('ignora o que foi arquivado (não está na lista)', () => {
    expect(summarize([inv('viagem')], movements, '2026-11-15').totalCents).toBe(130000);
  });
});

describe('goalProgress', () => {
  it('sem meta: null', () => {
    expect(goalProgress(inv('x'), 1000, '2026-11-30')).toBeNull();
  });
  it('com meta e data: quanto falta e quanto guardar por mês (contando o mês atual)', () => {
    const goal = goalProgress(inv('x', { target_cents: 500000, target_date: '2027-01-15' }), 200000, '2026-11-30');
    expect(goal).toMatchObject({ remainingCents: 300000, monthsLeft: 3, monthlyCents: 100000, reached: false });
    expect(goal?.ratio).toBeCloseTo(0.4);
  });
  it('arredonda o valor mensal para cima', () => {
    const goal = goalProgress(inv('x', { target_cents: 100000, target_date: '2027-01-10' }), 0, '2026-11-30');
    expect(goal?.monthlyCents).toBe(33334);
  });
  it('meta atingida: barra cheia e nada por mês', () => {
    const goal = goalProgress(inv('x', { target_cents: 100000, target_date: '2027-01-10' }), 120000, '2026-11-30');
    expect(goal).toMatchObject({ ratio: 1, remainingCents: 0, reached: true, monthlyCents: null });
  });
  it('prazo vencido: sem valor mensal', () => {
    const goal = goalProgress(inv('x', { target_cents: 100000, target_date: '2026-10-01' }), 0, '2026-11-30');
    expect(goal?.monthlyCents).toBeNull();
  });
  it('meta sem data: só o quanto falta', () => {
    const goal = goalProgress(inv('x', { target_cents: 100000 }), 25000, '2026-11-30');
    expect(goal).toMatchObject({ remainingCents: 75000, monthlyCents: null, monthsLeft: null });
  });
});
