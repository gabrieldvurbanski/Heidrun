import { Screen } from '@/components/screen';
import {
  featuredInsight,
  monthSummary,
  recentTransactions,
  spendingByCategory,
  spendingByCategoryYear,
} from '@/data/mock';
import { BalanceCard } from '@/features/dashboard/balance-card';
import { CategoryDonut } from '@/features/dashboard/category-donut';
import { DashboardHeader } from '@/features/dashboard/dashboard-header';
import { InsightCard } from '@/features/dashboard/insight-card';
import { QuickActions } from '@/features/dashboard/quick-actions';
import { RecentTransactions } from '@/features/dashboard/recent-transactions';
import { SummaryStats } from '@/features/dashboard/summary-stats';

/** Tela inicial (painel do mês). Por enquanto usa dados de exemplo. */
export default function DashboardScreen() {
  return (
    <Screen>
      <DashboardHeader monthLabel={monthSummary.monthLabel} />
      <BalanceCard
        monthLabel={monthSummary.monthLabel}
        incomeCents={monthSummary.incomeCents}
        expenseCents={monthSummary.expenseCents}
      />
      <QuickActions />
      <SummaryStats
        incomeCents={monthSummary.incomeCents}
        expenseCents={monthSummary.expenseCents}
        budgetCents={monthSummary.budgetCents}
      />
      <CategoryDonut monthData={spendingByCategory} yearData={spendingByCategoryYear} />
      <InsightCard title={featuredInsight.title} body={featuredInsight.body} />
      <RecentTransactions transactions={recentTransactions} />
    </Screen>
  );
}
