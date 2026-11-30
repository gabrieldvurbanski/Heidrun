import { View } from 'react-native';
import { Link } from 'expo-router';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react-native';

import { SectionHeader } from '@/components/section-header';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import type { Transaction } from '@/data/mock';
import { formatShortDate } from '@/lib/dates';
import { formatBRL } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';

function TransactionRow({ transaction, isLast }: { transaction: Transaction; isLast: boolean }) {
  const { colors } = useTheme();
  const isIncome = transaction.type === 'income';
  const Icon = isIncome ? ArrowDownLeft : ArrowUpRight;

  return (
    <View className="min-h-[64px] flex-row items-center gap-3 px-4">
      <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: 'rgba(255,255,255,0.06)' }}>
        <Icon size={18} color={isIncome ? colors.income : colors.expense} strokeWidth={2} />
      </View>
      <View
        className="flex-1 flex-row items-center gap-3 self-stretch"
        style={isLast ? undefined : { borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' }}>
        <View className="flex-1">
          <AppText variant="bodyStrong" numberOfLines={1}>
            {transaction.description}
          </AppText>
          <AppText variant="caption" tone="muted" numberOfLines={1}>
            {transaction.category} · {formatShortDate(transaction.date)}
          </AppText>
        </View>
        {/* O sinal (+/−) acompanha a cor, para quem não distingue verde de vermelho */}
        <AppText variant="bodyStrong" tone={isIncome ? 'income' : 'expense'} className="tabular-nums">
          {isIncome ? '+ ' : '− '}
          {formatBRL(transaction.amountCents)}
        </AppText>
      </View>
    </View>
  );
}

export function RecentTransactions({ transactions }: { transactions: Transaction[] }) {
  return (
    <View>
      <SectionHeader
        title="Últimos lançamentos"
        action={
          <Link href="/transacoes">
            <AppText variant="label" tone="primary" className="font-sans-semibold">
              Ver tudo
            </AppText>
          </Link>
        }
      />
      <Glass className="py-1">
        {transactions.map((transaction, index) => (
          <TransactionRow key={transaction.id} transaction={transaction} isLast={index === transactions.length - 1} />
        ))}
      </Glass>
    </View>
  );
}
