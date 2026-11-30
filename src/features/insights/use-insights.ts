import { useCategories, useCreditCards, useFutureCharges, useRecurringRules, useSettings, useTransactionsBetween } from '@/features/finance/api';
import { monthEnd, monthStart, todayISO, yearStart } from '@/lib/dates';
import { buildInsights } from './engine';

/** Período buscado pelo painel e pelas dicas (mesma chave de cache, então busca uma vez só). */
export function dashboardRange(today: string) {
  const historyStart = monthStart(today, -5);
  const thisYear = yearStart(today);
  return { from: historyStart < thisYear ? historyStart : thisYear, to: monthEnd(today) };
}

/** Junta perfil + gastos + contas fixas + parcelas e roda o motor de dicas. */
export function useInsights() {
  const today = todayISO();
  const { from, to } = dashboardRange(today);
  const settings = useSettings();
  const transactions = useTransactionsBetween(from, to);
  const categories = useCategories();
  const rules = useRecurringRules();
  const future = useFutureCharges(to);
  const cards = useCreditCards();

  const queries = [settings, transactions, categories, rules, future, cards];
  const error = queries.find((query) => query.error)?.error ?? null;
  const isReady = queries.every((query) => query.data !== undefined);

  const insights =
    isReady && settings.data
      ? buildInsights({
          today,
          profile: settings.data,
          transactions: transactions.data!,
          futureInstallments: future.data!,
          categories: categories.data!,
          rules: rules.data!,
          cards: cards.data!,
        })
      : [];

  return { insights, isReady, error, retry: () => queries.forEach((query) => query.refetch()) };
}
