import { describe, expect, it } from 'vitest';

import { buildInsights, buildTipsPlan, type InsightInput } from './engine';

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
const find = (input: InsightInput, id: string) => buildInsights(input).find((i) => i.id === id);

type Kind = NonNullable<InsightInput['investments']>[0]['kind'];
/** Caixinhas/aplicações com saldo inicial: [id, nome, tipo, saldo, extras]. */
function portfolio(items: [string, string, Kind, number, Partial<NonNullable<InsightInput['investments']>[0]>?][], moves: NonNullable<InsightInput['investmentMovements']> = []) {
  return {
    investments: items.map(([id, name, kind, , extra]) => ({ id, name, kind, target_cents: null, target_date: null, created_at: '2026-01-01T00:00:00Z', ...extra })),
    investmentMovements: [
      ...items.map(([id, , , cents]) => ({ investment_id: id, type: 'opening' as const, amount_cents: cents, occurred_on: '2026-01-01' })),
      ...moves,
    ],
  };
}
const cardTx = (amount: number, due: string) => ({ ...tx(amount, due, 'mercado', { credit_card_id: 'nu' }) });
const nubank = { id: 'nu', name: 'Nubank', closing_day: 25, due_day: 5, limit_cents: 300000 };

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

  it('no ritmo certo, comemora e manda a sobra para a reserva antes da meta de compra', () => {
    const profile = { goals: ['buy_something' as const], purchase_goal_name: 'Notebook', purchase_goal_cents: 500000 };
    const month = [...history, tx(50000, '2026-11-10')];
    // Sem reserva: a sobra vai para a reserva (etapa 3 vem antes dos objetivos).
    expect(buildInsights(base({ transactions: month }, profile)).find((i) => i.id === 'on-track')?.body).toContain('reserva de emergência');
    // Com a reserva completa (6 x R$ 2.500 = R$ 15.000), a sobra vai para o Notebook.
    const withReserve = base({ transactions: month, ...portfolio([['res', 'Reserva de emergência', 'caixinha', 1600000]]) }, profile);
    const win = buildInsights(withReserve).find((i) => i.id === 'on-track');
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

  describe('etapas', () => {
    it('gastando mais do que ganha: etapa 1', () => {
      expect(buildTipsPlan(base({}, { monthly_income_cents: 250000 })).stage.step).toBe(1);
    });
    it('mais de 30% da renda presa em parcelas e faturas: etapa 2', () => {
      const futureInstallments = [{ amount_cents: 160000, charged_on: '2026-12-10', installment_group_id: 'g' }];
      expect(buildTipsPlan(base({ futureInstallments })).stage.step).toBe(2);
    });
    it('sem reserva: etapa 3; reserva de 4 meses: etapa 4; reserva completa e sem metas: etapa 5', () => {
      expect(buildTipsPlan(base()).stage.step).toBe(3);
      expect(buildTipsPlan(base(portfolio([['r', 'Reserva', 'caixinha', 1000000]]))).stage.step).toBe(4);
      expect(buildTipsPlan(base(portfolio([['r', 'Reserva', 'caixinha', 1600000]]))).stage.step).toBe(5);
    });
  });

  describe('dívidas e cartão', () => {
    it('fatura que não cabe no que sobra da renda é alerta, com o custo do rotativo no "por quê"', () => {
      // renda 5.000 - aluguel 3.000 (fora do cartão) = 2.000 livres; fatura de 2.500 em 05/12
      const rules = [{ id: 'r', type: 'expense' as const, amount_cents: 300000, description: 'Aluguel', day_of_month: 5, business_day: null, credit_card_id: null, starts_on: '2026-01-01', ends_on: null, generated_through: '2026-11-18' }];
      const bill = find(base({ rules, cards: [nubank], futureInstallments: [{ amount_cents: 250000, charged_on: '2026-12-05', installment_group_id: null, credit_card_id: 'nu' }] }), 'card-bills');
      expect(bill?.kind).toBe('alert');
      expect(bill?.body).toContain('Nubank');
      expect(bill?.why).toContain('rotativo');
      expect(bill?.source?.url).toContain('agenciabrasil');
    });
    it('limite quase todo usado vira dica', () => {
      const transactions = [...history, cardTx(260000, '2026-12-05')].map((t) => ({ ...t, charged_on: t.charged_on > '2026-11-30' ? '2026-11-25' : t.charged_on }));
      expect(find(base({ transactions, cards: [nubank] }), 'card-limit')?.title).toContain('do limite usado');
    });
    it('renda comprometida acima de 30% é alerta com o número', () => {
      const futureInstallments = [{ amount_cents: 200000, charged_on: '2026-12-10', installment_group_id: 'g' }];
      expect(find(base({ futureInstallments }), 'debt-commitment')?.title).toBe('40% da renda de dezembro já está comprometida');
    });
  });

  describe('patrimônio', () => {
    it('reserva com caixinha "Reserva": mostra quantos meses cobre e quanto falta', () => {
      const fund = find(base(portfolio([['r', 'Reserva de emergência', 'caixinha', 500000]])), 'emergency-fund');
      expect(fund?.title).toBe('Sua reserva cobre 2 meses'); // 5.000 / 2.500 de essenciais
      expect(fund?.body.replace(/\s/g, ' ')).toContain('Faltam R$ 2.500 para o mínimo de 3 meses');
    });
    it('reserva completa é comemorada', () => {
      expect(find(base(portfolio([['r', 'Reserva', 'caixinha', 2000000]])), 'emergency-fund')?.kind).toBe('win');
    });
    it('ações e cripto acima de 50% sem reserva é alerta', () => {
      expect(ids(base(portfolio([['a', 'Ações', 'acoes', 400000], ['r', 'Reserva', 'caixinha', 100000]])))).toContain('risk-before-reserve');
    });
    it('taxa de poupança: guardar 20% ou mais é comemorado', () => {
      const moves = ['2026-08', '2026-09', '2026-10'].map((m) => ({ investment_id: 'r', type: 'deposit' as const, amount_cents: 100000, occurred_on: `${m}-06` }));
      const rate = find(base(portfolio([['r', 'Reserva', 'caixinha', 100000]], moves)), 'savings-rate');
      expect(rate?.kind).toBe('win'); // 1.000 de 5.000 = 20%
    });
    it('salário já caiu e nada foi guardado: "guarde primeiro"', () => {
      const salary = { ...tx(500000, '2026-11-05', null), type: 'income' as const };
      expect(ids(base({ transactions: [...history, salary], ...portfolio([['r', 'Reserva', 'caixinha', 100000]]) }))).toContain('pay-yourself-first');
    });
    it('resgatar enquanto gasta mais do que ganha é alerta', () => {
      const p = portfolio([['r', 'Reserva', 'caixinha', 500000]], [{ investment_id: 'r', type: 'withdraw', amount_cents: 80000, occurred_on: '2026-11-10' }]);
      expect(find(base(p, { monthly_income_cents: 250000 }), 'eating-wealth')?.kind).toBe('alert');
    });
    it('meta da caixinha fora do ritmo mostra quando chega e quanto guardar por mês', () => {
      const moves = ['2026-08', '2026-09', '2026-10'].map((m) => ({ investment_id: 'v', type: 'deposit' as const, amount_cents: 10000, occurred_on: `${m}-06` }));
      const goal = find(base(portfolio([['v', 'Viagem', 'caixinha', 0, { target_cents: 300000, target_date: '2027-05-01' }]], moves)), 'goal-v');
      // faltam 3.000 - 300 = 2.700 em 7 meses (nov a mai) = ~386/mês; ritmo atual 100/mês
      expect(goal?.title).toContain('no ritmo atual, só em');
      expect(goal?.body.replace(/\s/g, ' ')).toContain('R$ 386 por mês');
    });
    it('poupança com Selic alta: mostra a diferença em reais por ano', () => {
      const tip = find(base(portfolio([['p', 'Poupança', 'poupanca', 1000000]])), 'savings-vs-selic');
      expect(tip?.title.replace(/\s/g, ' ')).toBe('Na poupança, R$ 10.000 rendem cerca de R$ 617 por ano');
      expect(tip?.why).toContain('não recomendação');
    });
    it('mais de R$ 250 mil em produtos do FGC lembra do limite por instituição', () => {
      expect(ids(base(portfolio([['c', 'CDB', 'cdb', 30000000]])))).toContain('fgc');
    });
    it('em novembro lembra das despesas de janeiro', () => {
      expect(find(base(), 'seasonal')?.title).toBe('Janeiro traz IPVA, IPTU e material escolar');
    });
    it('aplicação sem atualizar o valor há mais de 2 meses', () => {
      expect(find(base(portfolio([['c', 'CDB Inter', 'cdb', 100000]])), 'stale-valuation')?.title).toBe('Atualize o valor de CDB Inter');
    });
    it('toda dica de patrimônio com "por quê" tem texto e, quando cita fonte, um link', () => {
      const all = buildInsights(base(portfolio([['p', 'Poupança', 'poupanca', 1000000], ['c', 'CDB', 'cdb', 30000000]])));
      for (const insight of all.filter((i) => i.source)) expect(insight.source?.url).toMatch(/^https:\/\//);
    });
  });
});

describe('limites por categoria', () => {
  const withLimits = (mercado: number | null, rest: number | null = null) =>
    categories.map((c) => ({ ...c, type: 'expense' as const, monthly_limit_cents: c.id === 'mercado' ? mercado : c.id === 'rest' ? rest : null }));

  it('categoria que estourou o limite vira alerta com link para os limites', () => {
    const input = base({ categories: withLimits(80000), transactions: [...history, tx(90000, '2026-11-10')] });
    expect(find(input, 'limit-mercado')).toMatchObject({
      kind: 'alert',
      title: 'Mercado passou do limite',
      action: { href: '/orcamento' },
    });
    expect(find(input, 'limit-mercado')?.body).toContain('acima');
  });

  it('perto do limite: diz quanto resta por dia', () => {
    const insight = find(base({ categories: withLimits(100000), transactions: [...history, tx(85000, '2026-11-10')] }), 'limit-mercado');
    expect(insight?.title).toBe('Mercado: 85% do limite usado');
    expect(insight?.body).toMatch(/Restam R\$\s150 de R\$\s1\.000 para 13 dias/);
  });

  it('folgado: nenhum alerta; e quem tem limite não recebe também o alerta de "passou da média"', () => {
    expect(find(base({ categories: withLimits(500000), transactions: [...history, tx(20000, '2026-11-10')] }), 'limit-mercado')).toBeUndefined();
    const spiking = [...history, tx(160000, '2026-11-10')]; // bem acima da média de R$ 1.000
    expect(find(base({ transactions: spiking }), 'spike-mercado')).toBeDefined();
    expect(find(base({ categories: withLimits(500000), transactions: spiking }), 'spike-mercado')).toBeUndefined();
  });
});
