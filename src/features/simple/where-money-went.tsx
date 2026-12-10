import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { formatBRL, formatPercent } from '@/lib/money';
import { palette } from '@/theme/palette';
import type { CategorySpend } from './home';

/** "Para onde foi": barras simples, da categoria em que mais gastou para a que menos gastou. */
export function WhereMoneyWent({ top, othersCents, totalCents }: { top: CategorySpend[]; othersCents: number; totalCents: number }) {
  const rows = othersCents > 0 ? [...top, { id: 'outras', name: 'Outras', cents: othersCents }] : top;
  const max = Math.max(...rows.map((row) => row.cents), 1);
  return (
    <View className="gap-3.5">
      {rows.map((row) => (
        <View
          key={row.id ?? 'sem'}
          className="gap-1.5"
          accessible
          accessibilityLabel={`${row.name}: ${formatBRL(row.cents)}, ${formatPercent(row.cents / totalCents)} do total`}>
          <View className="flex-row items-baseline justify-between gap-2">
            <AppText variant="label" className="flex-1 font-sans-semibold" numberOfLines={1}>
              {row.name}
            </AppText>
            <AppText variant="label">{formatBRL(row.cents)}</AppText>
          </View>
          <View className="h-2.5 overflow-hidden rounded-full" style={{ backgroundColor: palette.surfaceMuted }}>
            <View className="h-full rounded-full" style={{ width: `${(row.cents / max) * 100}%`, backgroundColor: palette.primary }} />
          </View>
        </View>
      ))}
    </View>
  );
}
