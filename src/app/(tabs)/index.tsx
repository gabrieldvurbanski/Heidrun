import { Screen } from '@/components/screen';
import {
  featuredInsight,
  monthSummary,
  recentTransactions,
  spendingByCategory,
  spendingByCategoryYear,
  spendingHistory,
  today,
} from '@/data/mock';
import { CategoryDonut } from '@/features/dashboard/category-donut';
import { DashboardHeader } from '@/features/dashboard/dashboard-header';
import { InsightCard } from '@/features/dashboard/insight-card';
import { QuickActions } from '@/features/dashboard/quick-actions';
import { RecentTransactions } from '@/features/dashboard/recent-transactions';
import { SpendingHistory } from '@/features/dashboard/spending-history';
import { SpendingReservoir } from '@/features/dashboard/spending-reservoir';

/**
 * Tela inicial. A ordem segue a pergunta da pessoa ao abrir o app:
 * "quanto ainda posso gastar?" → registrar → de onde veio → para onde foi.
 */
export default function DashboardScreen() {
  return (
    <Screen>
      <DashboardHeader monthLabel={monthSummary.monthLabel} />
      <SpendingReservoir spentCents={monthSummary.expenseCents} budgetCents={monthSummary.budgetCents} todayISO={today} />
      <QuickActions />
      <SpendingHistory data={spendingHistory} />
      <CategoryDonut monthData={spendingByCategory} yearData={spendingByCategoryYear} />
      <InsightCard title={featuredInsight.title} body={featuredInsight.body} />
      <RecentTransactions transactions={recentTransactions} />
    </Screen>
  );
}
