import { View } from 'react-native';
import { Link } from 'expo-router';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import { Card } from '@/components/ui/card';
import type { Transaction } from '@/data/mock';
import { formatBRL } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';

const shortDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' });

function TransactionRow({ transaction }: { transaction: Transaction }) {
  const { colors } = useTheme();
  const isIncome = transaction.type === 'income';
  const Icon = isIncome ? ArrowDownLeft : ArrowUpRight;
  // 'T12:00' evita que o fuso horário mude o dia
  const date = shortDate.format(new Date(`${transaction.date}T12:00:00`)).replace('.', '');

  return (
    <View className="min-h-[56px] flex-row items-center gap-3">
      <View className="h-11 w-11 items-center justify-center rounded-full bg-surface-muted">
        <Icon size={20} color={isIncome ? colors.income : colors.expense} strokeWidth={2} />
      </View>
      <View className="flex-1">
        <AppText variant="label" numberOfLines={1}>
          {transaction.description}
        </AppText>
        <AppText variant="caption" tone="muted" numberOfLines={1}>
          {transaction.category} · {date}
        </AppText>
      </View>
      <AppText variant="label" tone={isIncome ? 'income' : 'expense'}>
        {isIncome ? '+ ' : '− '}
        {formatBRL(transaction.amountCents)}
      </AppText>
    </View>
  );
}

export function RecentTransactions({ transactions }: { transactions: Transaction[] }) {
  return (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between">
        <AppText variant="heading">Últimos lançamentos</AppText>
        <Link href="/transacoes">
          <AppText variant="label" tone="primary">
            Ver tudo
          </AppText>
        </Link>
      </View>
      {transactions.map((transaction) => (
        <TransactionRow key={transaction.id} transaction={transaction} />
      ))}
    </Card>
  );
}
