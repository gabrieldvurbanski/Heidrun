import { View } from 'react-native';
import { ChevronRight, Lightbulb } from 'lucide-react-native';
import { Link } from 'expo-router';

import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { useTheme } from '@/theme/theme-provider';

type InsightCardProps = { title: string; body: string };

/** Destaque do motor de dicas: vidro com luz âmbar, sem gritar. */
export function InsightCard({ title, body }: InsightCardProps) {
  const { colors } = useTheme();

  return (
    <Glass tint="amber" className="gap-3 p-5">
      <View className="flex-row items-start gap-3">
        <View
          className="h-9 w-9 items-center justify-center rounded-full bg-primary"
          style={{ boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.6), inset 0 -3px 6px rgba(150,95,0,0.45)' }}>
          <Lightbulb size={17} color={colors.onPrimary} strokeWidth={2} />
        </View>
        <AppText variant="heading" className="flex-1 pt-1.5">
          {title}
        </AppText>
      </View>
      {/* Sobre vidro âmbar, o texto secundário é creme (do tom do vidro), não cinza */}
      <AppText style={{ color: '#D9CDB0' }}>{body}</AppText>
      <Link href="/dicas" className="self-start">
        <View className="min-h-[36px] flex-row items-center gap-1">
          <AppText variant="label" tone="primary" className="font-sans-semibold">
            Ver todas as dicas
          </AppText>
          <ChevronRight size={16} color={colors.primary} />
        </View>
      </Link>
    </Glass>
  );
}
