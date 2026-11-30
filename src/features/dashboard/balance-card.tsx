import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { AppText } from '@/components/ui/app-text';
import { formatPercent, splitBRL } from '@/lib/money';

type BalanceCardProps = { monthLabel: string; incomeCents: number; expenseCents: number };

/**
 * Cartão principal (amarelo). É o único lugar com amarelo em área grande:
 * o texto em cima dele é sempre escuro, para manter a leitura fácil.
 */
export function BalanceCard({ monthLabel, incomeCents, expenseCents }: BalanceCardProps) {
  const balanceCents = incomeCents - expenseCents;
  const savingsRatio = incomeCents > 0 ? balanceCents / incomeCents : 0;
  const isPositive = balanceCents >= 0;
  const { main, decimals } = splitBRL(balanceCents);

  return (
    <LinearGradient
      colors={['#F8D25E', '#F5C33B', '#EDB523']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ borderRadius: 28, overflow: 'hidden' }}>
      {/* Círculos decorativos — dão a sensação de "brilho" da referência */}
      <View className="absolute -right-12 -top-16 h-48 w-48 rounded-full bg-white/25" />
      <View className="absolute -bottom-20 right-16 h-40 w-40 rounded-full bg-white/15" />

      <View className="gap-4 p-6">
        <View className="flex-row items-center justify-between">
          <AppText variant="label" tone="onPrimary" className="opacity-80">
            Saldo de {monthLabel.toLowerCase()}
          </AppText>
          <View className="flex-row items-center gap-1.5 rounded-full bg-on-primary px-3 py-1">
            <View className={isPositive ? 'h-2 w-2 rounded-full bg-primary' : 'h-2 w-2 rounded-full bg-expense'} />
            <AppText variant="caption" className="font-sans-semibold text-primary">
              {isPositive ? 'No azul' : 'No vermelho'}
            </AppText>
          </View>
        </View>

        <AppText variant="display" tone="onPrimary" accessibilityLabel={`Saldo ${main}${decimals}`}>
          {main}
          <AppText variant="title" tone="onPrimary" className="opacity-70">
            {decimals}
          </AppText>
        </AppText>

        <AppText variant="label" tone="onPrimary" className="font-sans-medium opacity-80">
          Você guardou {formatPercent(Math.max(savingsRatio, 0))} do que entrou este mês
        </AppText>
      </View>
    </LinearGradient>
  );
}
