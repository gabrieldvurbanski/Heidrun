import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import type { Transaction } from '@/lib/database.types';
import { formatBRL } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';

import { tint } from '@/theme/palette';
type TransactionRowProps = {
  transaction: Transaction;
  categoryName: string;
  /** Texto pequeno ao lado da categoria (ex.: a data). */
  meta?: string;
  isLast?: boolean;
};

/** Uma linha de lançamento. Tocar abre a edição. */
export function TransactionRow({ transaction, categoryName, meta, isLast }: TransactionRowProps) {
  const { colors } = useTheme();
  const isIncome = transaction.type === 'income';
  const Icon = isIncome ? ArrowDownLeft : ArrowUpRight;
  const title = transaction.description || categoryName;
  const amount = `${isIncome ? '+ ' : '− '}${formatBRL(transaction.amount_cents)}`;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/novo-lancamento', params: { id: transaction.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${categoryName}, ${isIncome ? 'entrada' : 'gasto'} de ${formatBRL(transaction.amount_cents)}. Toque para editar.`}
      className="min-h-[64px] flex-row items-center gap-3 px-4 active:bg-white/5">
      <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: tint.subtle }}>
        <Icon size={18} color={isIncome ? colors.income : colors.expense} strokeWidth={2} />
      </View>
      <View
        className="flex-1 flex-row items-center gap-3 self-stretch"
        style={isLast ? undefined : { borderBottomWidth: 1, borderBottomColor: tint.hairline }}>
        <View className="flex-1">
          <AppText variant="bodyStrong" numberOfLines={1}>
            {title}
          </AppText>
          <AppText variant="caption" tone="muted" numberOfLines={1}>
            {meta ? `${categoryName} · ${meta}` : categoryName}
          </AppText>
        </View>
        {/* O sinal (+/−) acompanha a cor, para quem não distingue verde de vermelho */}
        <AppText variant="bodyStrong" tone={isIncome ? 'income' : 'expense'} className="tabular-nums">
          {amount}
        </AppText>
      </View>
    </Pressable>
  );
}
