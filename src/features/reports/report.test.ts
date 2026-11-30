import { describe, expect, it } from 'vitest';

import { buildCsv, chartMonths, csvFileName, fetchRange, filterByPayment, monthlyFlows, periodRange, topExpenses } from './report';

const today = '2026-11-18';

const tx = (over: Record<string, unknown>) => ({
  type: 'expense' as const,
  amount_cents: 1000,
  occurred_on: '2026-11-10',
  charged_on: '2026-11-10',
  description: null as string | null,
  category_id: 'merc' as string | null,
  account_id: 'cc',
  credit_card_id: null as string | null,
  installment_number: null as number | null,
  installment_count: null as number | null,
  ...over,
});

describe('periodRange', () => {
  it('cada atalho vira datas certas (até hoje, menos o mês passado)', () => {
    expect(periodRange('mes', today)).toEqual({ from: '2026-11-01', to: '2026-11-18', endMonth: '2026-11-01', months: 1 });
    expect(periodRange('mes-passado', today)).toEqual({ from: '2026-10-01', to: '2026-10-31', endMonth: '2026-10-01', months: 1 });
    expect(periodRange('3m', today)).toMatchObject({ from: '2026-09-01', to: '2026-11-18', months: 3 });
    expect(periodRange('6m', today)).toMatchObject({ from: '2026-06-01', months: 6 });
    expect(periodRange('ano', today)).toMatchObject({ from: '2026-01-01', months: 11 });
    expect(periodRange('12m', today)).toMatchObject({ from: '2025-12-01', months: 12 });
  });

  it('o gráfico mostra de 6 a 12 meses e a busca cobre o gráfico e o período', () => {
    expect(chartMonths(periodRange('mes', today))).toBe(6);
    expect(chartMonths(periodRange('ano', today))).toBe(11);
    expect(fetchRange(periodRange('mes', today))).toEqual({ from: '2026-06-01', to: '2026-11-18' });
    expect(fetchRange(periodRange('12m', today))).toEqual({ from: '2025-12-01', to: '2026-11-18' });
  });

  it('janeiro: "mês passado" é dezembro do ano anterior', () => {
    expect(periodRange('mes-passado', '2027-01-05')).toMatchObject({ from: '2026-12-01', to: '2026-12-31' });
  });
});

describe('filterByPayment', () => {
  const items = [tx({ account_id: 'cc' }), tx({ account_id: 'cc', credit_card_id: 'nu' }), tx({ account_id: 'carteira' })];
  it('conta = só o que saiu direto dela; cartão = só o cartão', () => {
    expect(filterByPayment(items, 'all')).toHaveLength(3);
    expect(filterByPayment(items, 'account:cc')).toEqual([items[0]]);
    expect(filterByPayment(items, 'card:nu')).toEqual([items[1]]);
    expect(filterByPayment(items, 'account:carteira')).toEqual([items[2]]);
  });
});

describe('monthlyFlows', () => {
  it('soma entradas e saídas por mês; o mês atual só até hoje', () => {
    const items = [
      tx({ type: 'income', amount_cents: 500000, charged_on: '2026-10-05' }),
      tx({ amount_cents: 120000, charged_on: '2026-10-20' }),
      tx({ amount_cents: 30000, charged_on: '2026-11-10' }),
      tx({ amount_cents: 99999, charged_on: '2026-11-25' }), // parcela futura: ainda não aconteceu
    ];
    const flows = monthlyFlows(items, '2026-11-01', 3, today);
    expect(flows.map((f) => [f.label, f.incomeCents, f.expenseCents])).toEqual([
      ['set', 0, 0],
      ['out', 500000, 120000],
      ['nov', 0, 30000],
    ]);
    expect(flows[2].fullLabel).toBe('Novembro de 2026');
  });
});

describe('topExpenses', () => {
  it('só gastos, do maior para o menor', () => {
    const items = [tx({ amount_cents: 10 }), tx({ type: 'income', amount_cents: 999 }), tx({ amount_cents: 50 }), tx({ amount_cents: 30 })];
    expect(topExpenses(items, 2).map((i) => i.amount_cents)).toEqual([50, 30]);
  });
});

describe('buildCsv', () => {
  const lookups = {
    categories: [{ id: 'merc', name: 'Mercado' }, { id: 'sal', name: 'Salário' }],
    accounts: [{ id: 'cc', name: 'Conta corrente' }],
    cards: [{ id: 'nu', name: 'Nubank' }],
  };

  it('padrão brasileiro: ";" e vírgula decimal, com marca UTF-8, do mais antigo ao mais novo', () => {
    const csv = buildCsv(
      [
        tx({ amount_cents: 123456, description: 'Geladeira; nova', credit_card_id: 'nu', occurred_on: '2026-10-20', charged_on: '2026-11-05', installment_number: 1, installment_count: 10 }),
        tx({ type: 'income', amount_cents: 500000, category_id: 'sal', occurred_on: '2026-11-01', charged_on: '2026-11-01' }),
      ],
      lookups,
    );
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv.slice(1).split('\r\n')).toEqual([
      'Data da compra;Data de cobrança;Tipo;Categoria;Descrição;Valor (R$);Pagar com;Parcela',
      '01/11/2026;01/11/2026;Entrada;Salário;;5000,00;Conta corrente;',
      '20/10/2026;05/11/2026;Saída;Mercado;"Geladeira; nova";-1234,56;Nubank (cartão);1/10',
      '',
    ]);
  });

  it('protege contra fórmulas e aspas na descrição; sem categoria fica claro', () => {
    const csv = buildCsv([tx({ description: '=SOMA(A1) "ok"', category_id: null, amount_cents: 5 })], lookups);
    expect(csv).toContain(`Sem categoria;"'=SOMA(A1) ""ok""";-0,05;`);
  });

  it('nome do arquivo com o período', () => {
    expect(csvFileName({ from: '2026-11-01', to: '2026-11-18' })).toBe('heidrun-2026-11-01-a-2026-11-18.csv');
  });
});
