import { useEffect, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { router } from 'expo-router';

import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { PrimaryButton } from '@/components/ui/primary-button';
import { daysLeftInMonth, formatMonthName, monthStart } from '@/lib/dates';
import { formatBRL, splitBRL } from '@/lib/money';

import { palette } from '@/theme/palette';
/** Texto secundário DENTRO do reservatório: creme (do tom do líquido), não cinza. */
const CREAM = palette.onAmberMuted;
const WAVE_AMPLITUDE = 5;

/**
 * Onda periódica para a superfície do líquido. A faixa tem o dobro da largura do card
 * e é deslocada em loop, então a emenda nunca aparece.
 */
function wavePath(width: number, height: number): string {
  const period = width / 4;
  let d = `M 0 ${WAVE_AMPLITUDE}`;
  for (let x = 0; x < width; x += period) {
    d += ` Q ${x + period / 4} 0 ${x + period / 2} ${WAVE_AMPLITUDE}`;
    d += ` Q ${x + (period * 3) / 4} ${WAVE_AMPLITUDE * 2} ${x + period} ${WAVE_AMPLITUDE}`;
  }
  return `${d} L ${width} ${height} L 0 ${height} Z`;
}

type SpendingReservoirProps = {
  /** Gastos até hoje. */
  spentCents: number;
  /** O que ainda vai vencer neste mês (contas fixas e parcelas). */
  committedCents: number;
  /** Já comprometido no mês seguinte (mostrado só na última semana do mês). */
  nextMonthCents: number;
  budgetCents: number;
  todayISO: string;
};

/**
 * O cartão principal: um reservatório de vidro com "mel" dentro.
 * O nível do líquido é quanto do orçamento AINDA resta para gastar no mês.
 */
export function SpendingReservoir({ spentCents, committedCents, nextMonthCents, budgetCents, todayISO }: SpendingReservoirProps) {
  // O que sobra de verdade: orçamento - já gasto - o que ainda vai vencer.
  const remainingCents = budgetCents - spentCents - committedCents;
  const isOver = remainingCents < 0;
  const remainingRatio = budgetCents > 0 ? Math.min(Math.max(remainingCents / budgetCents, 0), 1) : 0;
  const daysLeft = daysLeftInMonth(todayISO);
  const showNextMonth = daysLeft <= 7 && nextMonthCents > 0;
  const nextMonthName = formatMonthName(monthStart(todayISO, 1)).toLowerCase();
  const perDayCents = isOver ? 0 : Math.floor(remainingCents / daysLeft);
  const headline = splitBRL(Math.abs(remainingCents));

  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize({ width, height });
  };
  const liquidHeight = Math.round(size.height * remainingRatio);

  // Animação: o líquido sobe até o nível ao abrir e a superfície ondula devagar.
  const reduceMotion = useReducedMotion();
  const rise = useSharedValue(0); // 0 = vazio, 1 = no nível
  const drift = useSharedValue(0); // 0 → 1 = uma volta da onda

  useEffect(() => {
    if (size.width === 0) return;
    if (reduceMotion) {
      rise.value = 1;
      return;
    }
    rise.value = withDelay(150, withTiming(1, { duration: 1400, easing: Easing.out(Easing.exp) }));
    drift.value = withRepeat(withTiming(1, { duration: 7000, easing: Easing.linear }), -1, false);
  }, [size.width, reduceMotion, rise, drift]);

  const liquidStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - rise.value) * (liquidHeight + WAVE_AMPLITUDE * 2) }],
  }));
  const waveStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -drift.value * size.width }],
  }));

  const overByCommitments = isOver && spentCents <= budgetCents;
  const summary = isOver
    ? `Você passa ${formatBRL(-remainingCents)} do orçamento de ${formatBRL(budgetCents)}, contando o que ainda vence.`
    : `Ainda pode gastar ${formatBRL(remainingCents)} até o fim do mês, cerca de ${formatBRL(perDayCents)} por dia. Orçamento de ${formatBRL(budgetCents)}.`;

  return (
    <Glass radius={32} tint="amber" style={{ minHeight: 300 }}>
      <View onLayout={onLayout} accessible accessibilityLabel={summary} className="flex-1">
        {/* Líquido (atrás do conteúdo) */}
        {liquidHeight > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, height: liquidHeight + WAVE_AMPLITUDE * 2 }, liquidStyle]}>
            <Animated.View style={[{ width: size.width * 2, height: '100%' }, waveStyle]}>
              <Svg width={size.width * 2} height={liquidHeight + WAVE_AMPLITUDE * 2}>
                <Defs>
                  <LinearGradient id="honey" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor="#F7C844" stopOpacity="0.5" />
                    <Stop offset="1" stopColor="#E8961C" stopOpacity="0.26" />
                  </LinearGradient>
                </Defs>
                <Path d={wavePath(size.width * 2, liquidHeight + WAVE_AMPLITUDE * 2)} fill="url(#honey)" />
                {/* Linha iluminada da superfície */}
                <Path
                  d={wavePath(size.width * 2, liquidHeight + WAVE_AMPLITUDE * 2).split(' L ')[0]}
                  stroke="rgba(255, 228, 150, 0.75)"
                  strokeWidth={1.5}
                  fill="none"
                />
              </Svg>
            </Animated.View>
          </Animated.View>
        )}

        {/* Conteúdo */}
        <View className="flex-1 justify-between gap-6 p-6">
          <View className="gap-2">
            <View className="flex-row items-center justify-between gap-3">
              <AppText variant="label" style={{ color: CREAM }}>
                {overByCommitments ? 'Com o que vence, passa do limite' : isOver ? 'Passou do orçamento' : 'Ainda pode gastar'}
              </AppText>
              <Glass radius={999} className="px-3 py-1">
                <AppText variant="caption" className="font-sans-medium" style={{ color: CREAM }}>
                  {daysLeft === 1 ? 'último dia' : `faltam ${daysLeft} dias`}
                </AppText>
              </Glass>
            </View>

            <AppText variant="display" tone={isOver ? 'expense' : 'default'}>
              {isOver ? '− ' : ''}
              {headline.main}
              <AppText variant="amount" style={{ color: CREAM }}>
                {headline.decimals}
              </AppText>
            </AppText>

            <AppText style={{ color: CREAM }}>
              {!isOver && (
                <>
                  Cerca de <AppText className="font-sans-semibold text-ink">{formatBRL(perDayCents)}</AppText> por dia ·{' '}
                </>
              )}
              orçamento de {formatBRL(budgetCents)}
            </AppText>
          </View>

          <View className="flex-row gap-4">
            <View className="flex-1 gap-0.5">
              <AppText variant="caption" style={{ color: CREAM }}>
                Já gastou
              </AppText>
              <AppText variant="amount">{formatBRL(spentCents)}</AppText>
            </View>
            <View className="flex-1 gap-0.5">
              <AppText variant="caption" style={{ color: CREAM }}>
                A vencer este mês
              </AppText>
              <AppText variant="amount">{formatBRL(committedCents)}</AppText>
            </View>
          </View>
          {showNextMonth && (
            <View className="-mt-2 flex-row items-center justify-between rounded-2xl bg-black/25 px-4 py-2.5">
              <AppText variant="caption" style={{ color: CREAM }}>
                Já comprometido em {nextMonthName}
              </AppText>
              <AppText variant="label" className="font-sans-semibold text-ink">
                {formatBRL(nextMonthCents)}
              </AppText>
            </View>
          )}
        </View>
      </View>
    </Glass>
  );
}

/**
 * Versão do reservatório quando ainda não há orçamento definido:
 * mostra quanto já foi gasto e convida a definir um limite.
 */
export function NoBudgetReservoir({ spentCents }: { spentCents: number }) {
  const spent = splitBRL(spentCents);

  return (
    <Glass radius={32} tint="amber" className="gap-5 p-6">
      <View className="gap-2">
        <AppText variant="label" style={{ color: CREAM }}>
          Gasto neste mês
        </AppText>
        <AppText variant="display">
          {spent.main}
          <AppText variant="amount" style={{ color: CREAM }}>
            {spent.decimals}
          </AppText>
        </AppText>
        <AppText style={{ color: CREAM }}>
          Defina quanto quer gastar por mês para ver quanto ainda pode gastar a cada dia.
        </AppText>
      </View>
      <PrimaryButton label="Definir orçamento" onPress={() => router.push('/orcamento')} />
    </Glass>
  );
}
