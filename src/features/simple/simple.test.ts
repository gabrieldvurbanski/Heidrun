import { describe, expect, it } from 'vitest';

import { dueLabel, upcomingBills } from './bills';
import { spentThisMonth, topCategories, upcomingSpending } from './home';
import { defaultPayment, paymentColumns, paymentOptions, pressKey, quickCategories } from './quick-entry';

const today = '2026-12-10';
const spend = (cents: number, occurred_on: string, category_id: string | null = 'merc') => ({
  type: 'expense' as const,
  amount_cents: cents,
  occurred_on,
  category_id,
});

describe('gasto pela data da compra', () => {
  it('conta o que foi comprado neste mês até hoje, inclusive no cartão (cobrado só no mês que vem)', () => {
    const items = [
      spend(5000, '2026-12-02'),
      spend(12000, '2026-12-09'), // no cartão: a fatura vence em janeiro, mas o gasto foi hoje
      spend(99900, '2026-11-28'), // mês passado
      spend(30000, '2026-12-20'), // parcela marcada para o dia 20: ainda não aconteceu
      { type: 'income' as const, amount_cents: 400000, occurred_on: '2026-12-05', category_id: null },
    ];
    expect(spentThisMonth(items, today)).toBe(17000);
  });

  it('o que ainda vai sair: parcelas marcadas + contas fixas que o app ainda não lançou', () => {
    const rules = [
      { type: 'expense' as const, amount_cents: 150000, day_of_month: 20, business_day: null, starts_on: '2026-01-01', ends_on: null, generated_through: '2026-12-10' },
      { type: 'expense' as const, amount_cents: 9000, day_of_month: 5, business_day: null, starts_on: '2026-01-01', ends_on: null, generated_through: '2026-12-10' }, // já passou este mês
      { type: 'income' as const, amount_cents: 400000, day_of_month: 25, business_day: null, starts_on: '2026-01-01', ends_on: null, generated_through: null },
    ];
    const items = [spend(30000, '2026-12-20'), spend(30000, '2027-01-20'), spend(1000, '2026-12-10')];
    expect(upcomingSpending(rules, items, today)).toEqual({
      thisMonthCents: 30000 + 150000, // parcela do dia 20 + aluguel do dia 20
      nextMonthCents: 30000 + 150000 + 9000, // parcela de janeiro + aluguel + a conta do dia 5
    });
  });

  it('conta fixa já lançada pelo app (generated_through) não conta duas vezes', () => {
    const rules = [{ type: 'expense' as const, amount_cents: 5000, day_of_month: 11, business_day: null, starts_on: '2026-01-01', ends_on: null, generated_through: '2026-12-11' }];
    expect(upcomingSpending(rules, [spend(5000, '2026-12-11')], today).thisMonthCents).toBe(5000);
  });
});

describe('para onde foi', () => {
  it('categorias do mês, da maior para a menor, com o resto somado', () => {
    const items = [spend(5000, '2026-12-02', 'merc'), spend(3000, '2026-12-03', 'casa'), spend(2000, '2026-12-04', 'merc'), spend(100, '2026-12-04', null), spend(800, '2026-12-05', 'lazer')];
    const categories = [
      { id: 'merc', name: 'Mercado' },
      { id: 'casa', name: 'Moradia' },
      { id: 'lazer', name: 'Lazer' },
    ];
    const result = topCategories(items, categories, today, 2);
    expect(result.top).toEqual([
      { id: 'merc', name: 'Mercado', cents: 7000 },
      { id: 'casa', name: 'Moradia', cents: 3000 },
    ]);
    expect(result.othersCents).toBe(900);
    expect(result.totalCents).toBe(10900);
  });
});

describe('contas a pagar', () => {
  const nubank = { id: 'nu', name: 'Nubank', closing_day: 3, due_day: 10 };
  const rule = (over: Record<string, unknown>) => ({
    id: 'r',
    type: 'expense' as const,
    amount_cents: 18000,
    description: 'Luz',
    day_of_month: 15,
    business_day: null,
    credit_card_id: null,
    starts_on: '2026-01-01',
    ends_on: null,
    generated_through: '2026-12-10',
    ...over,
  });

  it('faturas (com o que já está nelas) e contas fixas, por data de vencimento', () => {
    const cardCharges = [
      { amount_cents: 138000, charged_on: '2026-12-10', credit_card_id: 'nu' }, // fatura que vence hoje
      { amount_cents: 25000, charged_on: '2027-01-10', credit_card_id: 'nu' }, // fatura aberta de janeiro
      { amount_cents: 4000, charged_on: '2027-01-10', credit_card_id: 'nu' },
    ];
    const rules = [
      rule({}),
      rule({ id: 'n', description: 'Netflix', amount_cents: 5590, day_of_month: 20, credit_card_id: 'nu' }), // entra na fatura de janeiro
    ];
    const bills = upcomingBills({ rules, cards: [nubank], cardCharges, today });
    expect(bills.map((b) => [b.name, b.amountCents, b.due, b.daysLeft, b.open])).toEqual([
      ['Fatura Nubank', 138000, '2026-12-10', 0, false],
      ['Luz', 18000, '2026-12-15', 5, false],
      ['Fatura Nubank', 25000 + 4000 + 5590, '2027-01-10', 31, true],
    ]);
  });

  it('conta que já venceu este mês aparece no mês que vem; fora do prazo não aparece', () => {
    const bills = upcomingBills({ rules: [rule({ day_of_month: 5 })], cards: [], cardCharges: [], today, horizonDays: 40 });
    expect(bills.map((b) => b.due)).toEqual(['2027-01-05']);
    expect(upcomingBills({ rules: [rule({ day_of_month: 5 })], cards: [], cardCharges: [], today, horizonDays: 10 })).toEqual([]);
  });

  it('conta encerrada ou de entrada não aparece', () => {
    expect(upcomingBills({ rules: [rule({ ends_on: '2026-12-01' }), rule({ type: 'income' })], cards: [], cardCharges: [], today })).toEqual([]);
  });

  it('texto do vencimento', () => {
    expect([dueLabel(0), dueLabel(1), dueLabel(5)]).toEqual(['vence hoje', 'vence amanhã', 'vence em 5 dias']);
  });
});

describe('Gastei em 2 toques', () => {
  const categories = [
    { id: 'casa', name: 'Moradia', type: 'expense' as const, sort_order: 1 },
    { id: 'merc', name: 'Mercado', type: 'expense' as const, sort_order: 2 },
    { id: 'saude', name: 'Saúde', type: 'expense' as const, sort_order: 3 },
    { id: 'outros', name: 'Outros', type: 'expense' as const, sort_order: 10 },
    { id: 'sal', name: 'Salário', type: 'income' as const, sort_order: 1 },
  ];

  it('categorias mais usadas primeiro, "Outros" sempre por último, só de gasto', () => {
    const recent = [
      { type: 'expense' as const, category_id: 'saude' },
      { type: 'expense' as const, category_id: 'saude' },
      { type: 'expense' as const, category_id: 'merc' },
      { type: 'expense' as const, category_id: 'outros' },
      { type: 'expense' as const, category_id: 'outros' },
      { type: 'expense' as const, category_id: 'outros' },
    ];
    expect(quickCategories(categories, recent).map((c) => c.id)).toEqual(['saude', 'merc', 'casa', 'outros']);
    expect(quickCategories(categories, recent, 3).map((c) => c.id)).toEqual(['saude', 'merc', 'outros']);
  });

  it('pagar com: cartão primeiro; lembra a última escolha se ainda existe', () => {
    const options = paymentOptions([{ id: 'nu', name: 'Nubank' }], [{ id: 'cc', name: 'Conta corrente' }]);
    expect(options).toEqual([
      { value: 'card:nu', label: 'Nubank' },
      { value: 'account:cc', label: 'Conta corrente' },
    ]);
    expect(defaultPayment(null, options)).toBe('card:nu');
    expect(defaultPayment('account:cc', options)).toBe('account:cc');
    expect(defaultPayment('card:apagado', options)).toBe('card:nu');
    expect(defaultPayment(null, [])).toBeNull();
    expect(paymentColumns('card:nu', [{ id: 'nu', payment_account_id: 'cc' }])).toEqual({ account_id: 'cc', credit_card_id: 'nu' });
    expect(paymentColumns('account:cc', [])).toEqual({ account_id: 'cc', credit_card_id: null });
  });

  it('teclado: dígitos entram pela direita, como na maquininha', () => {
    let cents = 0;
    for (const key of ['5', '0', '0', '0']) cents = pressKey(cents, key);
    expect(cents).toBe(5000); // R$ 50,00
    expect(pressKey(cents, 'apagar')).toBe(500);
    expect(pressKey(45, '00')).toBe(4500);
    expect(pressKey(9_999_999, '1')).toBe(9_999_999); // limite
    expect(pressKey(0, 'x')).toBe(0);
  });
});
