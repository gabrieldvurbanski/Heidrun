import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { cn } from '@/lib/cn';
import { formatBRL } from '@/lib/money';
import type { MonthFlow } from './report';

import { palette, tint } from '@/theme/palette';
const CHART_HEIGHT = 128;
/**
 * Cores das barras: azul e laranja da paleta de gráficos do app.
 * Não usamos o verde/vermelho de entrada/saída aqui porque, lado a lado, quem tem daltonismo
 * (deuteranopia) não distingue os dois. Este par passou na checagem de daltonismo e de contraste.
 * Os NÚMEROS continuam nas cores de texto; a legenda diz qual barra é qual.
 */
export const INCOME_BAR = '#338CED';
export const EXPENSE_BAR = '#E76624';

function Legend() {
  return (
    <View className="flex-row gap-4">
      {[
        { color: INCOME_BAR, label: 'Entradas' },
        { color: EXPENSE_BAR, label: 'Saídas' },
      ].map((item) => (
        <View key={item.label} className="flex-row items-center gap-1.5">
          <View className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: item.color }} />
          <AppText variant="caption" tone="muted">
            {item.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/**
 * Entradas × saídas de cada mês (barras lado a lado, mesma escala).
 * Toque num mês para ver os valores e quanto sobrou ou faltou.
 */
export function MonthBars({ data }: { data: MonthFlow[] }) {
  const [selected, setSelected] = useState(data.length - 1);
  const focus = data[Math.min(selected, data.length - 1)];
  // `|| 1` evita dividir por zero quando não há nada registrado.
  const max = Math.max(...data.flatMap((month) => [month.incomeCents, month.expenseCents])) || 1;
  const balance = focus.incomeCents - focus.expenseCents;

  const bar = (cents: number, color: string) => (
    <View
      className="flex-1 rounded-t-[4px] rounded-b-[1px]"
      style={{ height: cents > 0 ? Math.max((cents / max) * CHART_HEIGHT, 2) : 0, backgroundColor: color }}
    />
  );

  return (
    <Glass className="gap-4 p-5">
      {/* Detalhe do mês tocado */}
      <View className="gap-2">
        <AppText variant="label" className="font-sans-semibold">
          {focus.fullLabel}
        </AppText>
        <View className="flex-row gap-4">
          <View className="flex-1">
            <AppText variant="caption" tone="muted">
              Entradas
            </AppText>
            <AppText variant="bodyStrong">{formatBRL(focus.incomeCents)}</AppText>
          </View>
          <View className="flex-1">
            <AppText variant="caption" tone="muted">
              Saídas
            </AppText>
            <AppText variant="bodyStrong">{formatBRL(focus.expenseCents)}</AppText>
          </View>
          <View className="flex-1">
            <AppText variant="caption" tone="muted">
              {balance >= 0 ? 'Sobrou' : 'Faltou'}
            </AppText>
            <AppText variant="bodyStrong" tone={balance >= 0 ? 'income' : 'expense'}>
              {formatBRL(Math.abs(balance))}
            </AppText>
          </View>
        </View>
      </View>

      <Legend />

      <View>
        <View className="flex-row items-end gap-1" style={{ height: CHART_HEIGHT + 24 }}>
          {data.map((month, index) => {
            const isSelected = index === selected;
            return (
              <Pressable
                key={month.monthISO}
                onPress={() => setSelected(index)}
                accessibilityRole="button"
                accessibilityLabel={`${month.fullLabel}: entradas ${formatBRL(month.incomeCents)}, saídas ${formatBRL(month.expenseCents)}`}
                accessibilityState={{ selected: isSelected }}
                className="flex-1 items-center justify-end gap-1.5 rounded-lg px-0.5"
                style={{ height: CHART_HEIGHT + 24, backgroundColor: isSelected ? tint.subtle : 'transparent' }}>
                {/* 2px de respiro entre as duas barras do mês */}
                <View className="w-full flex-row items-end gap-[2px]" style={{ height: CHART_HEIGHT }}>
                  {bar(month.incomeCents, INCOME_BAR)}
                  {bar(month.expenseCents, EXPENSE_BAR)}
                </View>
                <AppText variant="caption" tone={isSelected ? 'default' : 'muted'} className={cn(isSelected && 'font-sans-semibold')}>
                  {month.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        {/* Linha de base discreta */}
        <View pointerEvents="none" className="absolute inset-x-0" style={{ top: CHART_HEIGHT, height: 1, backgroundColor: palette.surfaceMuted }} />
      </View>
    </Glass>
  );
}
