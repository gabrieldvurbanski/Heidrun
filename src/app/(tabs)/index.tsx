import { ErrorState, LoadingState } from '@/components/load-state';
import { Screen } from '@/components/screen';
import { CategoryDonut } from '@/features/dashboard/category-donut';
import { BirthdayCard } from '@/features/dashboard/birthday-card';
import { DashboardHeader } from '@/features/dashboard/dashboard-header';
import { QuickActions } from '@/features/dashboard/quick-actions';
import { RecentTransactions } from '@/features/dashboard/recent-transactions';
import { SpendingHistory } from '@/features/dashboard/spending-history';
import { NoBudgetReservoir, SpendingReservoir } from '@/features/dashboard/spending-reservoir';
import { friendlyError, useCategories, useSettings, useTransactionsBetween } from '@/features/finance/api';
import { categorySlices, inRange, spendingHistory, totals } from '@/features/finance/summaries';
import { ageOn, formatMonthName, isBirthday, monthEnd, monthStart, todayISO, yearStart } from '@/lib/dates';

/**
 * Tela inicial. A ordem segue a pergunta da pessoa ao abrir o app:
 * "quanto ainda posso gastar?" → registrar → de onde veio → para onde foi.
 */
export default function DashboardScreen() {
  const today = todayISO();
  const thisMonth = monthStart(today);
  const thisYear = yearStart(today);
  const historyStart = monthStart(today, -5);
  // Uma única busca cobre o mês, o histórico de 6 meses e o ano.
  const from = historyStart < thisYear ? historyStart : thisYear;
  const to = monthEnd(today);

  const transactions = useTransactionsBetween(from, to);
  const categories = useCategories();
  const settings = useSettings();

  const monthLabel = formatMonthName(today);
  const name = settings.data?.display_name ?? null;
  const birthDate = settings.data?.birth_date ?? null;
  const queries = [transactions, categories, settings];
  const error = queries.find((query) => query.error)?.error;

  if (error) {
    return (
      <Screen>
        <DashboardHeader monthLabel={monthLabel} name={name} />
        <ErrorState message={friendlyError(error)} onRetry={() => queries.forEach((query) => query.refetch())} />
      </Screen>
    );
  }

  if (!transactions.data || !categories.data || settings.isPending) {
    return (
      <Screen>
        <DashboardHeader monthLabel={monthLabel} name={name} />
        <LoadingState />
      </Screen>
    );
  }

  const all = transactions.data;
  const monthItems = inRange(all, thisMonth, to);
  const yearItems = inRange(all, thisYear, to);
  const { expenseCents } = totals(monthItems);
  const budgetCents = settings.data?.monthly_budget_cents ?? null;

  // O Ano reaproveita as cores do Mês, para a mesma categoria não mudar de cor ao alternar.
  const monthSlices = categorySlices(monthItems, categories.data);
  const yearSlices = categorySlices(yearItems, categories.data, {
    preferredColors: new Map(monthSlices.map((slice) => [slice.key, slice.colorIndex])),
  });

  const categoryNames = new Map(categories.data.map((category) => [category.id, category.name]));
  const categoryName = (id: string | null) => (id ? categoryNames.get(id) : undefined) ?? 'Sem categoria';

  return (
    <Screen>
      <DashboardHeader monthLabel={monthLabel} name={name} />
      {birthDate && isBirthday(birthDate, today) && <BirthdayCard name={name ?? 'você'} age={ageOn(birthDate, today)} />}
      {budgetCents ? (
        <SpendingReservoir spentCents={expenseCents} budgetCents={budgetCents} todayISO={today} />
      ) : (
        <NoBudgetReservoir spentCents={expenseCents} />
      )}
      <QuickActions />
      <SpendingHistory data={spendingHistory(all, today)} />
      <CategoryDonut monthSlices={monthSlices} yearSlices={yearSlices} />
      <RecentTransactions transactions={all.slice(0, 4)} categoryName={categoryName} />
    </Screen>
  );
}
