import { View } from 'react-native';
import { AlertTriangle, Lightbulb, Sparkles, type LucideIcon } from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { useTheme } from '@/theme/theme-provider';
import type { Insight, InsightKind } from './engine';

const LOOK: Record<InsightKind, { icon: LucideIcon; label: string; colorKey: 'expense' | 'primary' | 'income' }> = {
  alert: { icon: AlertTriangle, label: 'Atenção', colorKey: 'expense' },
  tip: { icon: Lightbulb, label: 'Dica', colorKey: 'primary' },
  win: { icon: Sparkles, label: 'Mandou bem', colorKey: 'income' },
};

/**
 * Uma dica. O tipo aparece por ícone + palavra (não só pela cor),
 * e o texto usa as cores normais de texto para ficar legível.
 */
export function InsightCard({ insight }: { insight: Insight }) {
  const { colors } = useTheme();
  const look = LOOK[insight.kind];
  const color = colors[look.colorKey];

  return (
    <Glass tint={insight.kind === 'tip' ? 'amber' : 'neutral'} className="gap-2 p-5">
      <View className="flex-row items-center gap-2">
        <look.icon size={16} color={color} strokeWidth={2.25} />
        <AppText variant="caption" className="font-sans-semibold" style={{ color }}>
          {look.label}
        </AppText>
      </View>
      <AppText variant="heading">{insight.title}</AppText>
      <AppText style={{ color: insight.kind === 'tip' ? '#D9CDB0' : colors.inkMuted }}>{insight.body}</AppText>
    </Glass>
  );
}
