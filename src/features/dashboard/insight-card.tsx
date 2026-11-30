import { View } from 'react-native';
import { ChevronRight, Lightbulb } from 'lucide-react-native';
import { Link } from 'expo-router';

import { AppText } from '@/components/ui/app-text';
import { useTheme } from '@/theme/theme-provider';

type InsightCardProps = { title: string; body: string };

/** Destaque do motor de dicas (Fase 4). Fundo amarelo-claro para chamar atenção sem gritar. */
export function InsightCard({ title, body }: InsightCardProps) {
  const { colors } = useTheme();

  return (
    <View className="gap-3 rounded-card bg-primary-soft p-5">
      <View className="flex-row items-center gap-2">
        <View className="h-8 w-8 items-center justify-center rounded-full bg-primary">
          <Lightbulb size={16} color={colors.onPrimary} strokeWidth={2} />
        </View>
        <AppText variant="caption" tone="primary" className="font-sans-bold uppercase tracking-wider">
          Dica do mês
        </AppText>
      </View>
      <AppText variant="heading">{title}</AppText>
      <AppText tone="muted">{body}</AppText>
      <Link href="/dicas" className="self-start">
        <View className="flex-row items-center gap-1 py-1">
          <AppText variant="label" tone="primary">
            Ver todas as dicas
          </AppText>
          <ChevronRight size={16} color={colors.primaryStrong} />
        </View>
      </Link>
    </View>
  );
}
