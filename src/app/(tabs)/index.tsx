import { Pressable, View } from 'react-native';
import { Link, router } from 'expo-router';
import { Settings } from 'lucide-react-native';

import { ErrorState, LoadingState } from '@/components/load-state';
import { Screen } from '@/components/screen';
import { SectionHeader } from '@/components/section-header';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { IconButton } from '@/components/ui/icon-button';
import { BirthdayCard } from '@/features/dashboard/birthday-card';
import { NoBudgetReservoir, SpendingReservoir } from '@/features/dashboard/spending-reservoir';
import { friendlyError, useCategories, useRecurringRules, useSettings, useTransactionsByPurchase } from '@/features/finance/api';
import { TransactionRow } from '@/features/finance/transaction-row';
import { useMonthGreenCelebration } from '@/features/heidi/use-month-green';
import { BillList } from '@/features/simple/bill-list';
import { spentThisMonth, topCategories, upcomingSpending } from '@/features/simple/home';
import { useBills } from '@/features/simple/use-bills';
import { WhereMoneyWent } from '@/features/simple/where-money-went';
import { ageOn, formatMonthName, formatRelativeDay, isBirthday, monthEnd, monthStart, todayISO } from '@/lib/dates';

function greetingFor(hour: number): string {
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

function SeeAll({ href, label }: { href: '/contas' | '/transacoes'; label: string }) {
  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="button" className="min-h-[36px] justify-center active:opacity-70">
        <AppText variant="label" tone="primary" className="font-sans-semibold">
          {label}
        </AppText>
      </Pressable>
    </Link>
  );
}

/**
 * Tela inicial (modo simples). Responde três perguntas, nesta ordem:
 * quanto ainda posso gastar? · o que tenho para pagar? · para onde foi o dinheiro?
 * No cartão, o gasto conta no DIA DA COMPRA; a fatura aparece em "Contas a pagar".
 */
export default function HomeScreen() {
  const today = todayISO();
  const settings = useSettings();
  const categories = useCategories();
  const rules = useRecurringRules();
  // Mês passado (para a comemoração do "mês no azul"), este mês e o próximo (parcelas já marcadas).
  const purchases = useTransactionsByPurchase(monthStart(today, -1), monthEnd(monthStart(today, 1)));
  const { bills, error: billsError, retry: retryBills } = useBills();
  useMonthGreenCelebration(purchases.data ?? undefined);

  const name = settings.data?.display_name ?? null;
  const birthDate = settings.data?.birth_date ?? null;
  const header = (
    <View className="flex-row items-center justify-between">
      <View className="flex-1">
        <AppText variant="label" tone="muted">
          {greetingFor(new Date().getHours())}
          {name ? `, ${name}` : ''}
        </AppText>
        <AppText variant="title">{formatMonthName(today)}</AppText>
      </View>
      <IconButton icon={Settings} label="Configurações e mais ferramentas" size="sm" onPress={() => router.push('/ajustes')} />
    </View>
  );

  const queries = [settings, categories, rules, purchases];
  const error = queries.find((q) => q.error)?.error ?? billsError;
  if (error) {
    return (
      <Screen>
        {header}
        <ErrorState
          message={friendlyError(error)}
          onRetry={() => {
            queries.forEach((q) => q.refetch());
            retryBills();
          }}
        />
      </Screen>
    );
  }
  if (!purchases.data || !categories.data || !rules.data || settings.isPending || !bills) {
    return (
      <Screen>
        {header}
        <LoadingState />
      </Screen>
    );
  }

  const items = purchases.data;
  const spent = spentThisMonth(items, today);
  const upcoming = upcomingSpending(rules.data, items, today);
  const budget = settings.data?.monthly_budget_cents ?? null;
  const where = topCategories(items, categories.data, today);
  const recent = items.filter((t) => t.occurred_on <= today).slice(0, 3);
  const categoryName = (id: string | null) => categories.data?.find((c) => c.id === id)?.name ?? 'Sem categoria';

  return (
    <Screen>
      {header}
      {birthDate && isBirthday(birthDate, today) && <BirthdayCard name={name ?? 'você'} age={ageOn(birthDate, today)} />}

      {budget ? (
        <SpendingReservoir
          spentCents={spent}
          committedCents={upcoming.thisMonthCents}
          nextMonthCents={upcoming.nextMonthCents}
          budgetCents={budget}
          todayISO={today}
        />
      ) : (
        <NoBudgetReservoir spentCents={spent} />
      )}

      <View>
        <SectionHeader title="Contas a pagar" action={bills.length > 3 ? <SeeAll href="/contas" label="Ver todas" /> : undefined} />
        <Glass className="py-1">
          {bills.length ? (
            <BillList bills={bills.slice(0, 3)} />
          ) : (
            <AppText tone="muted" className="px-4 py-5">
              Nenhuma conta para os próximos dias. Cadastre cartões e contas fixas em Contas.
            </AppText>
          )}
        </Glass>
      </View>

      <View>
        <SectionHeader title="Para onde foi" />
        <Glass className="p-5">
          {where.top.length ? (
            <WhereMoneyWent {...where} />
          ) : (
            <AppText tone="muted">Ainda sem gastos neste mês. Toque no + para registrar.</AppText>
          )}
        </Glass>
      </View>

      {recent.length > 0 && (
        <View>
          <SectionHeader title="Últimos gastos" action={<SeeAll href="/transacoes" label="Ver tudo" />} />
          <Glass className="py-1">
            {recent.map((transaction, index) => (
              <TransactionRow
                key={transaction.id}
                transaction={transaction}
                categoryName={categoryName(transaction.category_id)}
                meta={formatRelativeDay(transaction.occurred_on)}
                isLast={index === recent.length - 1}
              />
            ))}
          </Glass>
        </View>
      )}
    </Screen>
  );
}
