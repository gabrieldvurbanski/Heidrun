/**
 * DADOS DE EXEMPLO — apenas para o protótipo visual (Fase 0).
 * Na Fase 1 isto será substituído pelos dados reais do Supabase.
 * Todos os valores estão em CENTAVOS.
 */

export type TransactionType = 'income' | 'expense';

export type Transaction = {
  id: string;
  description: string;
  category: string;
  date: string; // ISO: '2026-11-28'
  amountCents: number;
  type: TransactionType;
};

export type CategorySpending = { name: string; amountCents: number };

export const monthSummary = {
  monthLabel: 'Novembro',
  incomeCents: 845_000,
  expenseCents: 496_710,
  budgetCents: 730_000, // limite somado de todas as categorias
};

/** Já ordenado do maior para o menor gasto; a ordem define a cor de cada categoria. */
export const spendingByCategory: CategorySpending[] = [
  { name: 'Moradia', amountCents: 165_000 },
  { name: 'Alimentação', amountCents: 124_090 },
  { name: 'Transporte', amountCents: 72_000 },
  { name: 'Lazer', amountCents: 61_020 },
  { name: 'Outros', amountCents: 74_600 },
];

export const recentTransactions: Transaction[] = [
  { id: '1', description: 'Mercado do bairro', category: 'Alimentação', date: '2026-11-28', amountCents: 23_480, type: 'expense' },
  { id: '2', description: 'Projeto freelance', category: 'Renda extra', date: '2026-11-27', amountCents: 120_000, type: 'income' },
  { id: '3', description: 'Aplicativo de transporte', category: 'Transporte', date: '2026-11-26', amountCents: 3_890, type: 'expense' },
  { id: '4', description: 'Streaming', category: 'Lazer', date: '2026-11-25', amountCents: 5_590, type: 'expense' },
];

export const featuredInsight = {
  title: 'Delivery subiu 38% este mês',
  body: 'Comparado à sua média dos últimos 3 meses. Trocar 2 pedidos por semana por comida de casa economiza cerca de R$\u00A0180 por mês.',
};

/** Mesmo formato, acumulado do ano (para o seletor Mês | Ano). */
export const spendingByCategoryYear: CategorySpending[] = [
  { name: 'Moradia', amountCents: 1_815_000 },
  { name: 'Alimentação', amountCents: 1_302_400 },
  { name: 'Transporte', amountCents: 748_300 },
  { name: 'Lazer', amountCents: 590_150 },
  { name: 'Outros', amountCents: 811_900 },
];
