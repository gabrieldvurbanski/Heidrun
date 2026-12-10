import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { SectionHeader } from '@/components/section-header';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { SegmentedControl } from '@/components/ui/segmented-control';
import type { CategorySlice } from '@/features/finance/summaries';
import { cn } from '@/lib/cn';
import { formatBRL, formatPercent } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';

import { palette, tint } from '@/theme/palette';
const SIZE = 184;
const STROKE = 20;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const GAP = 3; // espaço entre as fatias, para separar cores vizinhas
/** "Outros" não é uma categoria de verdade: cor neutra, para não competir com as reais. */
const OTHERS_COLOR = '#6F6A5F';

type Period = 'month' | 'year';

type Arc = CategorySlice & { ratio: number; length: number; start: number; color: string };

/** Calcula onde cada fatia começa no anel e quanto ela ocupa (função pura). */
function buildArcs(slices: CategorySlice[], colors: readonly string[]): Arc[] {
  const total = slices.reduce((sum, slice) => sum + slice.amountCents, 0);
  const arcs: Arc[] = [];
  let start = 0;
  for (const slice of slices) {
    const ratio = total > 0 ? slice.amountCents / total : 0;
    const length = Math.max(ratio * CIRCUMFERENCE - GAP, 0);
    arcs.push({ ...slice, ratio, length, start, color: slice.colorIndex < 0 ? OTHERS_COLOR : colors[slice.colorIndex % colors.length] });
    start += ratio * CIRCUMFERENCE;
  }
  return arcs;
}

type CategoryDonutProps = {
  monthSlices: CategorySlice[];
  yearSlices: CategorySlice[];
};

/**
 * "Para onde foi" da tela inicial: a rosca com a escolha Mês/Ano.
 * As cores vêm de summaries.ts: quem aparece no Mês e no Ano mantém a mesma cor.
 */
export function CategoryDonut({ monthSlices, yearSlices }: CategoryDonutProps) {
  const [period, setPeriod] = useState<Period>('month');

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
            onChange={setPeriod}
          />
        }
      />
      {/* key: ao trocar de período, a seleção de categoria recomeça */}
      <CategoryRing
        key={period}
        slices={period === 'month' ? monthSlices : yearSlices}
        totalLabel={period === 'month' ? 'Gasto no mês' : 'Gasto no ano'}
        emptyText={period === 'month' ? 'Nenhum gasto registrado neste mês ainda.' : 'Nenhum gasto registrado neste ano ainda.'}
      />
    </View>
  );
}

type CategoryRingProps = { slices: CategorySlice[]; totalLabel: string; emptyText: string };

/**
 * Rosca por categoria + legenda com valores (usada na tela inicial e nos Relatórios).
 * Toque numa categoria (na legenda ou no anel) para destacá-la.
 */
export function CategoryRing({ slices, totalLabel, emptyText }: CategoryRingProps) {
  const { chart } = useTheme();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const arcs = buildArcs(slices, chart);
  const total = arcs.reduce((sum, arc) => sum + arc.amountCents, 0);
  const focus = arcs.find((arc) => arc.key === selectedKey) ?? null;
  const toggle = (key: string) => setSelectedKey((current) => (current === key ? null : key));

  return (
    <Glass className="gap-5 p-5">
      {arcs.length === 0 ? (
        <AppText tone="muted" className="py-6 text-center">
          {emptyText}
        </AppText>
      ) : (
        <>
          <View className="items-center justify-center">
            <Svg width={SIZE} height={SIZE}>
              <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={palette.surfaceMuted} strokeWidth={STROKE} fill="none" />
              {/* Gira -90° para a primeira fatia começar no topo */}
              <G transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}>
                {arcs.map((arc) => (
                  <Circle
                    key={arc.key}
                    cx={SIZE / 2}
                    cy={SIZE / 2}
                    r={RADIUS}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth={selectedKey === arc.key ? STROKE + 4 : STROKE}
                    strokeDasharray={`${arc.length} ${CIRCUMFERENCE - arc.length}`}
                    strokeDashoffset={-arc.start}
                    opacity={selectedKey === null || selectedKey === arc.key ? 1 : 0.25}
                    onPress={() => toggle(arc.key)}
                  />
                ))}
              </G>
            </Svg>

            {/* Texto no centro da rosca */}
            <View pointerEvents="none" className="absolute items-center px-8">
              <AppText variant="caption" tone="muted" numberOfLines={1}>
                {focus ? focus.name : totalLabel}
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
            {arcs.map((arc) => {
              const isSelected = selectedKey === arc.key;
              return (
                <Pressable
                  key={arc.key}
                  onPress={() => toggle(arc.key)}
                  accessibilityRole="button"
                  accessibilityLabel={`${arc.name}: ${formatBRL(arc.amountCents)}, ${formatPercent(arc.ratio)} do total`}
                  accessibilityState={{ selected: isSelected }}
                  style={isSelected ? { backgroundColor: tint.subtle } : undefined}
                  className={cn(
                    'min-h-[44px] flex-row items-center gap-3 rounded-xl px-2',
                    selectedKey !== null && !isSelected && 'opacity-50',
                  )}>
                  <View className="h-3 w-3 rounded-full" style={{ backgroundColor: arc.color }} />
                  <AppText variant="label" className="flex-1">
                    {arc.name}
                  </AppText>
                  <AppText variant="caption" tone="muted" className="w-10 text-right">
                    {formatPercent(arc.ratio)}
                  </AppText>
                  <AppText variant="label" className="min-w-[96px] text-right tabular-nums">
                    {formatBRL(arc.amountCents)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </Glass>
  );
}
