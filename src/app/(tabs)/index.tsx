import { Link } from 'expo-router';
import { View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';

import { ErrorState, LoadingState } from '@/components/load-state';
import { Screen } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';
import { categoryLimitProgress } from '@/features/budget/category-limits';
import { LimitsCard } from '@/features/budget/limits-card';
import { BirthdayCard } from '@/features/dashboard/birthday-card';
import { CategoryDonut } from '@/features/dashboard/category-donut';
import { DashboardHeader } from '@/features/dashboard/dashboard-header';
import { QuickActions } from '@/features/dashboard/quick-actions';
import { RecentTransactions } from '@/features/dashboard/recent-transactions';
import { SpendingHistory } from '@/features/dashboard/spending-history';
import { NoBudgetReservoir, SpendingReservoir } from '@/features/dashboard/spending-reservoir';
import { friendlyError, useCategories, useCreditCards, useFutureCharges, useRecurringRules, useSettings, useTransactionsBetween } from '@/features/finance/api';
import { cardsById, nextMonthCommitments, upcomingThisMonth } from '@/features/finance/commitments';
import { categorySlices, inRange, spendingHistory, totals } from '@/features/finance/summaries';
import { InsightCard } from '@/features/insights/insight-card';
import { dashboardRange, useInsights } from '@/features/insights/use-insights';
import { useMonthGreenCelebration } from '@/features/heidi/use-month-green';
import { ageOn, formatMonthName, isBirthday, monthStart, todayISO, yearStart } from '@/lib/dates';

/**
 * Tela inicial. A ordem segue a pergunta da pessoa ao abrir o app:
 * "quanto ainda posso gastar?" → registrar → de onde veio → para onde foi.
 */
export default function DashboardScreen() {
  const today = todayISO();
  const thisMonth = monthStart(today);
  const thisYear = yearStart(today);
  // Uma única busca cobre o mês, o histórico de 6 meses e o ano (a mesma das dicas).
  const { from, to } = dashboardRange(today);

  const transactions = useTransactionsBetween(from, to);
  const categories = useCategories();
  const settings = useSettings();
  const rules = useRecurringRules();
  const futureCharges = useFutureCharges(to);
  const cards = useCreditCards();
  const { insights } = useInsights();
  useMonthGreenCelebration(transactions.data ?? undefined);

  const monthLabel = formatMonthName(today);
  const name = settings.data?.display_name ?? null;
  const birthDate = settings.data?.birth_date ?? null;
  const queries = [transactions, categories, settings, rules];
  const error = queries.find((query) => query.error)?.error;

  if (error) {
    return (
      <Screen>
        <DashboardHeader monthLabel={monthLabel} name={name} />
        <ErrorState message={friendlyError(error)} onRetry={() => queries.forEach((query) => query.refetch())} />
      </Screen>
    );
  }

  if (!transactions.data || !categories.data || !rules.data || settings.isPending) {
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
  // "Já gastou" = até hoje. O que tem data mais para frente no mês (parcelas, agendados) é "a vencer".
  // Pela data de cobrança: compra no cartão conta no mês em que a fatura vence.
  const cardMap = cardsById(cards.data);
  const { expenseCents } = totals(monthItems.filter((item) => item.charged_on <= today));
  const committedCents = upcomingThisMonth(rules.data, monthItems, today, cardMap).reduce((sum, item) => sum + item.amountCents, 0);
  const nextMonthCents = nextMonthCommitments(rules.data, futureCharges.data ?? [], today, cardMap);
  const topInsight = insights[0];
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
        <SpendingReservoir
          spentCents={expenseCents}
          committedCents={committedCents}
          nextMonthCents={nextMonthCents}
          budgetCents={budgetCents}
          todayISO={today}
        />
      ) : (
        <NoBudgetReservoir spentCents={expenseCents} />
      )}
      <QuickActions />
      {topInsight && (
        <View className="gap-2">
          <InsightCard insight={topInsight} />
          {insights.length > 1 && (
            <Link href="/dicas" className="self-start">
              <View className="min-h-[36px] flex-row items-center gap-1">
                <AppText variant="label" tone="primary" className="font-sans-semibold">
                  Ver as {insights.length} dicas para você
                </AppText>
                <ChevronRight size={16} color="#F5C33B" />
              </View>
            </Link>
          )}
        </View>
      )}
      <LimitsCard progress={categoryLimitProgress(monthItems, categories.data, today)} />
      <SpendingHistory data={spendingHistory(all, today)} />
      <CategoryDonut monthSlices={monthSlices} yearSlices={yearSlices} />
      <RecentTransactions transactions={all.slice(0, 4)} categoryName={categoryName} />
    </Screen>
  );
}
