import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { AlertTriangle, ChevronDown, ChevronUp, ExternalLink, Lightbulb, Sparkles, type LucideIcon } from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { useTheme } from '@/theme/theme-provider';
import type { Insight, InsightKind } from './engine';

import { palette, tint } from '@/theme/palette';
const LOOK: Record<InsightKind, { icon: LucideIcon; label: string; colorKey: 'expense' | 'primary' | 'income' }> = {
  alert: { icon: AlertTriangle, label: 'Atenção', colorKey: 'expense' },
  tip: { icon: Lightbulb, label: 'Dica', colorKey: 'primary' },
  win: { icon: Sparkles, label: 'Mandou bem', colorKey: 'income' },
};

/**
 * Uma dica. O tipo aparece por ícone + palavra (não só pela cor).
 * "Por quê?" abre a explicação e a fonte; o atalho leva ao lugar certo do app.
 */
export function InsightCard({ insight }: { insight: Insight }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const look = LOOK[insight.kind];
  const color = colors[look.colorKey];
  const isTip = insight.kind === 'tip';
  const textColor = isTip ? palette.onAmberMuted : colors.inkMuted;
  const hasWhy = Boolean(insight.why);

  return (
    <Glass tint={isTip ? 'amber' : 'neutral'} className="gap-2 p-5">
      <View className="flex-row items-center gap-2">
        <look.icon size={16} color={color} strokeWidth={2.25} />
        <AppText variant="caption" className="font-sans-semibold" style={{ color }}>
          {look.label}
        </AppText>
      </View>
      <AppText variant="heading">{insight.title}</AppText>
      <AppText style={{ color: textColor }}>{insight.body}</AppText>

      {open && insight.why && (
        <View className="mt-1 gap-2 rounded-2xl p-3" style={{ backgroundColor: tint.subtle }}>
          <AppText variant="caption" className="font-sans-semibold" style={{ color: colors.ink }}>
            Por que isso importa
          </AppText>
          <AppText variant="caption" className="leading-5" style={{ color: textColor }}>
            {insight.why}
          </AppText>
          {insight.source && (
            <Pressable
              onPress={() => Linking.openURL(insight.source!.url)}
              accessibilityRole="link"
              accessibilityLabel={`Fonte: ${insight.source.label}`}
              className="flex-row items-center gap-1.5 active:opacity-70">
              <ExternalLink size={13} color={colors.primaryStrong} strokeWidth={2} />
              <AppText variant="caption" tone="primary" className="flex-1 font-sans-medium">
                Fonte: {insight.source.label}
              </AppText>
            </Pressable>
          )}
        </View>
      )}

      {(hasWhy || insight.action) && (
        <View className="mt-1 flex-row flex-wrap items-center gap-x-5 gap-y-2">
          {hasWhy && (
            <Pressable
              onPress={() => setOpen((value) => !value)}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={open ? 'Esconder o porquê' : 'Por que esta dica?'}
              hitSlop={8}
              className="min-h-[32px] flex-row items-center gap-1 active:opacity-70">
              <AppText variant="label" tone="primary" className="font-sans-semibold">
                {open ? 'Esconder' : 'Por quê?'}
              </AppText>
              {open ? <ChevronUp size={16} color={colors.primaryStrong} /> : <ChevronDown size={16} color={colors.primaryStrong} />}
            </Pressable>
          )}
          {insight.action && (
            <Pressable
              onPress={() => router.push(insight.action!.href as Href)}
              accessibilityRole="button"
              hitSlop={8}
              className="min-h-[32px] justify-center active:opacity-70">
              <AppText variant="label" tone="primary" className="font-sans-semibold">
                {insight.action.label} →
              </AppText>
            </Pressable>
          )}
        </View>
      )}
    </Glass>
  );
}
