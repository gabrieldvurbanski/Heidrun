import { useCategories, useCreditCards, useFutureCharges, useRecurringRules, useSettings, useTransactionsBetween } from '@/features/finance/api';
import { useInvestmentMovements, useInvestments } from '@/features/investments/api';
import { monthEnd, monthStart, todayISO, yearStart } from '@/lib/dates';
import { buildTipsPlan, type TipsPlan } from './engine';
import type { InsightInput } from './types';

/** Período buscado pelo painel e pelas dicas (mesma chave de cache, então busca uma vez só). */
export function dashboardRange(today: string) {
  const historyStart = monthStart(today, -5);
  const thisYear = yearStart(today);
  return { from: historyStart < thisYear ? historyStart : thisYear, to: monthEnd(today) };
}

/** Junta TUDO (perfil, gastos, contas fixas, cartões, parcelas, caixinhas e investimentos) e roda o motor de dicas. */
export function useInsights() {
  const today = todayISO();
  const { from, to } = dashboardRange(today);
  const settings = useSettings();
  const transactions = useTransactionsBetween(from, to);
  const categories = useCategories();
  const rules = useRecurringRules();
  const future = useFutureCharges(to);
  const cards = useCreditCards();
  const investments = useInvestments();
  const movements = useInvestmentMovements();

  const queries = [settings, transactions, categories, rules, future, cards];
  // Caixinhas/investimentos são opcionais: se a busca falhar, as dicas seguem sem eles.
  const optional = [investments, movements];
  const error = queries.find((query) => query.error)?.error ?? null;
  const isReady =
    queries.every((query) => query.data !== undefined) && optional.every((query) => query.data !== undefined || query.isError);

  const input: InsightInput | null =
    isReady && settings.data
      ? {
          today,
          profile: settings.data,
          transactions: transactions.data!,
          futureInstallments: future.data!,
          categories: categories.data!,
          rules: rules.data!,
          cards: cards.data!,
          investments: investments.data ?? [],
          investmentMovements: movements.data ?? [],
        }
      : null;
  const plan: TipsPlan | null = input ? buildTipsPlan(input) : null;

  return { insights: plan?.insights ?? [], stage: plan?.stage ?? null, plan, input, isReady, error, retry: () => [...queries, ...optional].forEach((query) => query.refetch()) };
}
