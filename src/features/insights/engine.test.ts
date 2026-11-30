import { describe, expect, it } from 'vitest';

import { buildInsights, type InsightInput } from './engine';

const categories = [
  { id: 'moradia', name: 'Moradia', budget_group: 'essential' as const },
  { id: 'mercado', name: 'Mercado', budget_group: 'essential' as const },
  { id: 'rest', name: 'Restaurantes', budget_group: 'lifestyle' as const },
];

const tx = (amount: number, date: string, category: string | null = 'mercado', extra: Partial<InsightInput['transactions'][0]> = {}) => ({
  type: 'expense' as const, amount_cents: amount, charged_on: date, category_id: category, description: null,
  recurring_rule_id: null, installment_group_id: null, credit_card_id: null, ...extra,
});

/** 3 meses anteriores "normais": R$ 3.000/mês (R$ 1.500 moradia + R$ 1.000 mercado + R$ 500 restaurantes). */
const history = ['2026-08', '2026-09', '2026-10'].flatMap((m) => [
  tx(150000, `${m}-05`, 'moradia'), tx(100000, `${m}-12`, 'mercado'), tx(50000, `${m}-20`, 'rest'),
]);

const base = (over: Partial<InsightInput> = {}, profile: Partial<InsightInput['profile']> = {}): InsightInput => ({
  today: '2026-11-18',
  profile: { monthly_income_cents: 500000, monthly_budget_cents: 400000, goals: [], purchase_goal_name: null, purchase_goal_cents: null, ...profile },
  transactions: history,
  futureInstallments: [],
  categories,
  rules: [],
  ...over,
});

const ids = (input: InsightInput) => buildInsights(input).map((i) => i.id);

describe('motor de dicas', () => {
  it('quem acabou de começar recebe a dica de registrar por uma semana', () => {
    expect(ids(base({ transactions: [] }))[0]).toBe('getting-started');
  });

  it('orçamento estourado vira o primeiro alerta', () => {
    const insights = buildInsights(base({ transactions: [...history, tx(410000, '2026-11-10', 'moradia')] }));
    expect(insights[0]).toMatchObject({ id: 'budget-over', kind: 'alert' });
  });

  it('conta fixa que ainda vai vencer pode estourar o orçamento', () => {
    const rules = [{ id: 'r', type: 'expense' as const, amount_cents: 150000, description: 'Aluguel', day_of_month: 25, business_day: null, credit_card_id: null, starts_on: '2026-01-01', ends_on: null, generated_through: '2026-11-18' }];
    const insights = buildInsights(base({ rules, transactions: [...history, tx(300000, '2026-11-10')] }));
    expect(insights[0].title).toBe('As contas a vencer vão estourar o orçamento');
  });

  it('ritmo acima do limite gera alerta com quanto dá para gastar por dia', () => {
    // R$ 3.000 de gasto variável em 18 dias -> projeção ~R$ 5.000 > R$ 4.000
    const insights = buildInsights(base({ transactions: [...history, tx(300000, '2026-11-15')] }));
    const pace = insights.find((i) => i.id === 'budget-pace');
    expect(pace?.kind).toBe('alert');
    expect(pace?.body).toContain('por dia');
  });

  it('no ritmo certo, comemora e sugere mandar a sobra para a meta de compra', () => {
    const insights = buildInsights(
      base({ transactions: [...history, tx(50000, '2026-11-10')] }, { goals: ['buy_something'], purchase_goal_name: 'Notebook', purchase_goal_cents: 500000 }),
    );
    const win = insights.find((i) => i.id === 'on-track');
    expect(win?.kind).toBe('win');
    expect(win?.body).toContain('Notebook');
  });

  it('meta de compra: calcula os meses com o que sobra da renda', () => {
    // renda 5.000 - média 3.000 = 2.000/mês -> R$ 5.000 em 3 meses
    const goal = buildInsights(base({}, { goals: ['buy_something'], purchase_goal_name: 'Notebook', purchase_goal_cents: 500000 })).find((i) => i.id === 'purchase-goal');
    expect(goal?.title).toBe('Notebook: cerca de 3 meses');
  });

  it('meta de compra sem sobra vira alerta', () => {
    const goal = buildInsights(base({}, { monthly_income_cents: 280000, goals: ['buy_something'], purchase_goal_name: 'Carro', purchase_goal_cents: 9000000 })).find((i) => i.id === 'purchase-goal');
    expect(goal?.kind).toBe('alert');
  });

  it('gastar mais do que ganha é alerta', () => {
    expect(ids(base({}, { monthly_income_cents: 250000 }))).toContain('over-income');
  });

  it('reserva de emergência usa 6x os gastos essenciais', () => {
    const fund = buildInsights(base({}, { goals: ['emergency_fund'] })).find((i) => i.id === 'emergency-fund');
    // essenciais = 1.500 + 1.000 = 2.500/mês -> reserva de R$ 15.000
    expect(fund?.title.replace(/\s/g, ' ')).toBe('Sua reserva ideal: R$ 15.000'); // o R$ usa espaço que não quebra
  });

  it('categoria acima da média gera alerta com nome e diferença', () => {
    const spike = buildInsights(base({ transactions: [...history, tx(90000, '2026-11-12', 'rest')] })).find((i) => i.id === 'spike-rest');
    expect(spike?.title).toBe('Restaurantes já passou da sua média');
  });

  it('parcelas futuras são alerta para quem quer sair das dívidas', () => {
    const futureInstallments = [{ amount_cents: 45900, charged_on: '2026-12-28', installment_group_id: 'g' }, { amount_cents: 45900, charged_on: '2027-01-28', installment_group_id: 'g' }];
    const debt = buildInsights(base({ futureInstallments }, { goals: ['get_out_of_debt'] })).find((i) => i.id === 'installments');
    expect(debt?.kind).toBe('alert');
    expect(debt?.body).toContain('janeiro de 2027');
  });

  it('sem contas fixas cadastradas, sugere cadastrar; com contas, mostra o peso delas', () => {
    expect(ids(base())).toContain('no-fixed');
    const rules = [{ id: 'r', type: 'expense' as const, amount_cents: 300000, description: 'Aluguel', day_of_month: 5, business_day: null, credit_card_id: null, starts_on: '2026-01-01', ends_on: null, generated_through: '2026-11-18' }];
    const fixed = buildInsights(base({ rules })).find((i) => i.id === 'fixed-costs');
    expect(fixed?.kind).toBe('alert'); // R$ 3.000 de R$ 5.000 = 60% da renda
  });

  it('recebimentos: renda vira a soma deles e avisa quantos dias faltam para o próximo', () => {
    const salario = { id: 's', type: 'income' as const, amount_cents: 300000, description: 'Salário', day_of_month: null, business_day: 5, credit_card_id: null, starts_on: '2026-01-01', ends_on: null, generated_through: '2026-11-18' };
    const adiantamento = { ...salario, id: 'a', amount_cents: 150000, description: 'Adiantamento', day_of_month: 20, business_day: null };
    const insights = buildInsights(base({ rules: [salario, adiantamento] }, { monthly_income_cents: 100000 }));
    const next = insights.find((i) => i.id === 'next-income');
    expect(next?.title).toBe('Faltam 2 dias para Adiantamento'); // 18/11 -> 20/11
    expect(next?.body).toContain('por dia');
    // renda = 3.000 + 1.500 = 4.500 (> gastos médios de 3.000): não alerta "gastando mais do que ganha"
    expect(insights.map((i) => i.id)).not.toContain('over-income');
  });

  it('dicas saem ordenadas por prioridade (alertas antes)', () => {
    const list = buildInsights(base({ transactions: [...history, tx(410000, '2026-11-10')] }, { goals: ['start_investing'] }));
    const priorities = list.map((i) => i.priority);
    expect([...priorities].sort((a, b) => b - a)).toEqual(priorities);
  });
});
