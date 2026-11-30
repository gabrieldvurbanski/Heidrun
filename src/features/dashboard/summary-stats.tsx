import { View } from 'react-native';
import { ArrowDownLeft, ArrowUpRight, type LucideIcon } from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import { Card } from '@/components/ui/card';
import { formatBRL, formatPercent } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';

type FlowStatProps = { label: string; cents: number; type: 'income' | 'expense'; icon: LucideIcon };

function FlowStat({ label, cents, type, icon: Icon }: FlowStatProps) {
  const { colors } = useTheme();
  const color = type === 'income' ? colors.income : colors.expense;

  return (
    <View className="flex-1 gap-3 rounded-2xl border border-border bg-surface p-4">
      <View className="flex-row items-center gap-2">
        <View className="h-7 w-7 items-center justify-center rounded-full bg-surface-muted">
          <Icon size={15} color={color} strokeWidth={2.25} />
        </View>
        <AppText variant="caption" tone="muted" className="font-sans-medium">
          {label}
        </AppText>
      </View>
      {/* O sinal (+/−) acompanha a cor, para quem não distingue verde de vermelho */}
      <AppText variant="bodyStrong" tone={type}>
        {type === 'income' ? '+ ' : '− '}
        {formatBRL(cents)}
      </AppText>
    </View>
  );
}

type SummaryStatsProps = { incomeCents: number; expenseCents: number; budgetCents: number };

/** Entradas × saídas do mês e quanto do orçamento já foi usado. */
export function SummaryStats({ incomeCents, expenseCents, budgetCents }: SummaryStatsProps) {
  const usedRatio = budgetCents > 0 ? expenseCents / budgetCents : 0;
  const remainingCents = budgetCents - expenseCents;
  const isOver = remainingCents < 0;

  return (
    <View className="gap-3">
      <View className="flex-row gap-3">
        <FlowStat label="Entradas" cents={incomeCents} type="income" icon={ArrowDownLeft} />
        <FlowStat label="Saídas" cents={expenseCents} type="expense" icon={ArrowUpRight} />
      </View>

      <Card className="gap-3 p-4">
        <View className="flex-row items-baseline justify-between">
          <AppText variant="label">Orçamento do mês</AppText>
          <AppText variant="caption" tone="muted">
            {formatPercent(usedRatio)} usado
          </AppText>
        </View>
        <View className="h-2.5 overflow-hidden rounded-full bg-surface-muted">
          <View
            className={isOver ? 'h-full rounded-full bg-expense' : 'h-full rounded-full bg-primary'}
            style={{ width: `${Math.min(usedRatio, 1) * 100}%` }}
          />
        </View>
        <AppText variant="caption" tone={isOver ? 'expense' : 'muted'}>
          {isOver
            ? `Passou ${formatBRL(-remainingCents)} do limite`
            : `Restam ${formatBRL(remainingCents)} de ${formatBRL(budgetCents)}`}
        </AppText>
      </Card>
    </View>
  );
}
