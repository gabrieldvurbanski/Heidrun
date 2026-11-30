import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { SectionHeader } from '@/components/section-header';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import type { MonthSpending } from '@/features/finance/summaries';
import { cn } from '@/lib/cn';
import { formatBRL } from '@/lib/money';
import { glass } from '@/theme/palette';

const CHART_HEIGHT = 112;

/**
 * Quanto foi gasto em cada mês. O mês atual (em andamento) fica em âmbar.
 * Toque numa barra para ver o valor daquele mês.
 */
export function SpendingHistory({ data }: { data: MonthSpending[] }) {
  const currentIndex = data.length - 1;
  const [selected, setSelected] = useState(currentIndex);

  // `|| 1` evita dividir por zero quando ainda não há nenhum gasto.
  const max = Math.max(...data.map((item) => item.amountCents)) || 1;
  // Média só dos meses anteriores que tiveram gastos (mês sem uso não puxa a média para baixo).
  const previous = data.slice(0, currentIndex).filter((item) => item.amountCents > 0);
  const averageCents = previous.length
    ? Math.round(previous.reduce((sum, item) => sum + item.amountCents, 0) / previous.length)
    : null;
  const focus = data[selected];

  return (
    <View>
      <SectionHeader title="Gastos por mês" />
      <Glass className="gap-4 p-5">
        <View className="flex-row items-end justify-between">
          <View>
            <AppText variant="caption" tone="muted">
              {selected === currentIndex ? `${focus.label} até hoje` : `Total de ${focus.label}`}
            </AppText>
            <AppText variant="amount">{formatBRL(focus.amountCents)}</AppText>
          </View>
          {averageCents !== null && (
            <View className="items-end">
              <AppText variant="caption" tone="muted">
                Média anterior
              </AppText>
              <AppText variant="label">{formatBRL(averageCents)}</AppText>
            </View>
          )}
        </View>

        <View className="flex-row items-end gap-2" style={{ height: CHART_HEIGHT + 22 }}>
          {data.map((item, index) => {
            const isCurrent = index === currentIndex;
            const isSelected = index === selected;
            return (
              <Pressable
                key={item.monthISO}
                onPress={() => setSelected(index)}
                accessibilityRole="button"
                accessibilityLabel={`${item.label}: ${formatBRL(item.amountCents)}`}
                accessibilityState={{ selected: isSelected }}
                className="flex-1 items-center justify-end gap-1.5"
                style={{ height: CHART_HEIGHT + 22 }}>
                <View
                  className="w-full rounded-t-[6px] rounded-b-[2px]"
                  style={{
                    height: Math.max((item.amountCents / max) * CHART_HEIGHT, 3),
                    backgroundColor: isCurrent ? '#F5C33B' : isSelected ? 'rgba(255,255,255,0.32)' : 'rgba(255,255,255,0.13)',
                    boxShadow: isCurrent ? glass.liquidPrimary : 'inset 0 1px 0 rgba(255,255,255,0.18)',
                  }}
                />
                <AppText variant="caption" tone={isSelected ? 'default' : 'muted'} className={cn(isSelected && 'font-sans-semibold')}>
                  {item.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </Glass>
    </View>
  );
}
