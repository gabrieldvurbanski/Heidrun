import { View } from 'react-native';
import { Link } from 'expo-router';

import { SectionHeader } from '@/components/section-header';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { TransactionRow } from '@/features/finance/transaction-row';
import type { Transaction } from '@/lib/database.types';
import { formatRelativeDay } from '@/lib/dates';

type RecentTransactionsProps = {
  transactions: Transaction[];
  categoryName: (id: string | null) => string;
};

export function RecentTransactions({ transactions, categoryName }: RecentTransactionsProps) {
  return (
    <View>
      <SectionHeader
        title="Últimos lançamentos"
        action={
          transactions.length > 0 ? (
            <Link href="/transacoes">
              <AppText variant="label" tone="primary" className="font-sans-semibold">
                Ver tudo
              </AppText>
            </Link>
          ) : undefined
        }
      />
      <Glass className="py-1">
        {transactions.length === 0 ? (
          <AppText tone="muted" className="px-4 py-5">
            Nenhum lançamento ainda. Toque no + para registrar o primeiro gasto.
          </AppText>
        ) : (
          transactions.map((transaction, index) => (
            <TransactionRow
              key={transaction.id}
              transaction={transaction}
              categoryName={categoryName(transaction.category_id)}
              meta={formatRelativeDay(transaction.occurred_on)}
              isLast={index === transactions.length - 1}
            />
          ))
        )}
      </Glass>
    </View>
  );
}
