import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import type { Investment } from '@/lib/database.types';
import { formatMonthShort, todayISO } from '@/lib/dates';
import { formatBRL } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';
import { INVESTMENT_KINDS } from './kinds';
import { goalProgress, type GoalProgress } from './summary';

/** 'jan/27': mês e ano curtos da data da meta. */
export function shortMonthYear(iso: string): string {
  return `${formatMonthShort(iso)}/${iso.slice(2, 4)}`;
}

/** Frase da meta: quanto falta e quanto guardar por mês. */
export function goalSentence(goal: GoalProgress, targetDate: string | null): string {
  if (goal.reached) return 'Meta atingida!';
  const missing = `Faltam ${formatBRL(goal.remainingCents)}`;
  if (goal.monthlyCents && targetDate) {
    return `${missing} · guarde ${formatBRL(goal.monthlyCents)}/mês até ${shortMonthYear(targetDate)}`;
  }
  if (targetDate && targetDate < todayISO()) return `${missing} · o prazo (${shortMonthYear(targetDate)}) passou`;
  return missing;
}

/** Barra de progresso da meta (mel; verde quando chega lá). */
export function GoalBar({ ratio, reached }: { ratio: number; reached: boolean }) {
  const { colors } = useTheme();
  return (
    <View className="h-2 overflow-hidden rounded-full bg-white/10">
      <View
        className="h-full rounded-full"
        style={{ width: `${ratio * 100}%`, backgroundColor: reached ? colors.income : colors.primary }}
      />
    </View>
  );
}

type InvestmentRowProps = { investment: Investment; balanceCents: number; onPress: () => void };

/** Uma caixinha ou aplicação na lista: ícone, nome, saldo e, se tiver, a meta. */
export function InvestmentRow({ investment, balanceCents, onPress }: InvestmentRowProps) {
  const { colors } = useTheme();
  const kind = INVESTMENT_KINDS[investment.kind];
  const Icon = kind.icon;
  const goal = goalProgress(investment, balanceCents, todayISO());

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${investment.name}, ${kind.label}, ${formatBRL(balanceCents)}${goal ? `. ${goalSentence(goal, investment.target_date)}` : ''}`}
      className="active:opacity-80">
      <Glass className="gap-3 p-4">
        <View className="flex-row items-center gap-3">
          <Glass tint="amber" radius={999} style={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center' }}>
            <Icon size={20} color={colors.primary} strokeWidth={1.75} />
          </Glass>
          <View className="flex-1 gap-0.5">
            <AppText variant="bodyStrong" numberOfLines={1}>
              {investment.name}
            </AppText>
            <AppText variant="caption" tone="muted">
              {kind.label}
            </AppText>
          </View>
          <AppText variant="amount" className="tabular-nums">
            {formatBRL(balanceCents)}
          </AppText>
        </View>
        {goal && (
          <View className="gap-1.5">
            <GoalBar ratio={goal.ratio} reached={goal.reached} />
            <AppText variant="caption" tone={goal.reached ? 'income' : 'muted'}>
              {goalSentence(goal, investment.target_date)} · meta {formatBRL(investment.target_cents ?? 0)}
            </AppText>
          </View>
        )}
      </Glass>
    </Pressable>
  );
}
