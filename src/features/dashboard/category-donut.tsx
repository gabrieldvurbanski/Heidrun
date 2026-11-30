import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { SectionHeader } from '@/components/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import type { CategorySpending } from '@/data/mock';
import { cn } from '@/lib/cn';
import { formatBRL, formatPercent } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';

const SIZE = 184;
const STROKE = 20;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const GAP = 3; // espaço entre as fatias, para separar cores vizinhas

type Period = 'month' | 'year';

/** Calcula onde cada fatia começa no anel e quanto ela ocupa (função pura, fácil de testar). */
function buildSlices(data: CategorySpending[], total: number, colors: readonly string[]) {
  const slices = [];
  let start = 0;
  for (const [index, item] of data.entries()) {
    const ratio = total > 0 ? item.amountCents / total : 0;
    const length = Math.max(ratio * CIRCUMFERENCE - GAP, 0);
    slices.push({ ...item, index, ratio, length, start, color: colors[index % colors.length] });
    start += ratio * CIRCUMFERENCE;
  }
  return slices;
}

type CategoryDonutProps = {
  monthData: CategorySpending[];
  yearData: CategorySpending[];
};

/**
 * "Para onde foi seu dinheiro": rosca por categoria + legenda com valores.
 * Toque numa categoria (na legenda ou no anel) para destacá-la.
 */
export function CategoryDonut({ monthData, yearData }: CategoryDonutProps) {
  const { chart } = useTheme();
  const [period, setPeriod] = useState<Period>('month');
  const [selected, setSelected] = useState<number | null>(null);

  const data = period === 'month' ? monthData : yearData;
  const total = data.reduce((sum, item) => sum + item.amountCents, 0);

  const slices = buildSlices(data, total, chart);

  const toggle = (index: number) => setSelected((current) => (current === index ? null : index));
  const focus = selected === null ? null : slices[selected];

  return (
    <View>
      <SectionHeader
        title="Para onde foi"
        action={
          <SegmentedControl
          options={[
            { value: 'month', label: 'Mês' },
            { value: 'year', label: 'Ano' },
          ]}
          value={period}
            onChange={(value) => {
              setPeriod(value);
              setSelected(null);
            }}
          />
        }
      />
      <Glass className="gap-5 p-5">

      <View className="items-center justify-center">
        <Svg width={SIZE} height={SIZE}>
          {/* Trilho de fundo */}
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke="rgba(255,255,255,0.06)" strokeWidth={STROKE} fill="none" />
          {/* Gira -90° para a primeira fatia começar no topo */}
          <G transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}>
            {slices.map((slice) => (
              <Circle
                key={slice.name}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={RADIUS}
                fill="none"
                stroke={slice.color}
                strokeWidth={selected === slice.index ? STROKE + 4 : STROKE}
                strokeDasharray={`${slice.length} ${CIRCUMFERENCE - slice.length}`}
                strokeDashoffset={-slice.start}
                opacity={selected === null || selected === slice.index ? 1 : 0.25}
                onPress={() => toggle(slice.index)}
              />
            ))}
          </G>
        </Svg>

        {/* Texto no centro da rosca */}
        <View pointerEvents="none" className="absolute items-center px-8">
          <AppText variant="caption" tone="muted" numberOfLines={1}>
            {focus ? focus.name : period === 'month' ? 'Gasto no mês' : 'Gasto no ano'}
          </AppText>
          <AppText variant="amount" numberOfLines={1}>
            {formatBRL(focus ? focus.amountCents : total)}
          </AppText>
          {focus && (
            <AppText variant="caption" tone="muted">
              {formatPercent(focus.ratio)} do total
            </AppText>
          )}
        </View>
      </View>

      {/* Legenda = tabela: nome, % e valor. A cor só acompanha, nunca é a única pista. */}
      <View className="gap-1">
        {slices.map((slice) => {
          const dimmed = selected !== null && selected !== slice.index;
          return (
            <Pressable
              key={slice.name}
              onPress={() => toggle(slice.index)}
              accessibilityRole="button"
              accessibilityLabel={`${slice.name}: ${formatBRL(slice.amountCents)}, ${formatPercent(slice.ratio)} do total`}
              accessibilityState={{ selected: selected === slice.index }}
              style={selected === slice.index ? { backgroundColor: 'rgba(255,255,255,0.07)' } : undefined}
              className={cn(
                'min-h-[44px] flex-row items-center gap-3 rounded-xl px-2',
                
                dimmed && 'opacity-50',
              )}>
              <View className="h-3 w-3 rounded-full" style={{ backgroundColor: slice.color }} />
              <AppText variant="label" className="flex-1 font-sans-medium">
                {slice.name}
              </AppText>
              <AppText variant="caption" tone="muted" className="w-10 text-right">
                {formatPercent(slice.ratio)}
              </AppText>
              <AppText variant="label" className="min-w-[96px] text-right tabular-nums">
                {formatBRL(slice.amountCents)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      </Glass>
    </View>
  );
}
