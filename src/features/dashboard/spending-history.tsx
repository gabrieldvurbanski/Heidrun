import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { SectionHeader } from '@/components/section-header';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import type { MonthSpending } from '@/data/mock';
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

  const max = Math.max(...data.map((item) => item.amountCents));
  const previous = data.slice(0, currentIndex);
  const averageCents = Math.round(previous.reduce((sum, item) => sum + item.amountCents, 0) / previous.length);
  const focus = data[selected];

  return (
    <View>
      <SectionHeader title="Gastos por mês" />
      <Glass className="gap-4 p-5">
        <View className="flex-row items-end justify-between">
          <View>
            <AppText variant="caption" tone="muted">
              {selected === currentIndex ? `${focus.month} até hoje` : `Total de ${focus.month}`}
            </AppText>
            <AppText variant="amount">{formatBRL(focus.amountCents)}</AppText>
          </View>
          <View className="items-end">
            <AppText variant="caption" tone="muted">
              Média anterior
            </AppText>
            <AppText variant="label">{formatBRL(averageCents)}</AppText>
          </View>
        </View>

        <View className="flex-row items-end gap-2" style={{ height: CHART_HEIGHT + 22 }}>
          {data.map((item, index) => {
            const isCurrent = index === currentIndex;
            const isSelected = index === selected;
            return (
              <Pressable
                key={item.month}
                onPress={() => setSelected(index)}
                accessibilityRole="button"
                accessibilityLabel={`${item.month}: ${formatBRL(item.amountCents)}`}
                accessibilityState={{ selected: isSelected }}
                className="flex-1 items-center justify-end gap-1.5"
                style={{ height: CHART_HEIGHT + 22 }}>
                <View
                  className="w-full rounded-t-[6px] rounded-b-[2px]"
                  style={{
                    height: Math.max((item.amountCents / max) * CHART_HEIGHT, 4),
                    backgroundColor: isCurrent ? '#F5C33B' : isSelected ? 'rgba(255,255,255,0.32)' : 'rgba(255,255,255,0.13)',
                    boxShadow: isCurrent ? glass.liquidPrimary : 'inset 0 1px 0 rgba(255,255,255,0.18)',
                  }}
                />
                <AppText variant="caption" tone={isSelected ? 'default' : 'muted'} className={cn(isSelected && 'font-sans-semibold')}>
                  {item.month}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </Glass>
    </View>
  );
}
