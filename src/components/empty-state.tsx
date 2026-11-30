import { View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';

import { useTheme } from '@/theme/theme-provider';
import { AppText } from './ui/app-text';
import { Card } from './ui/card';

type EmptyStateProps = { icon: LucideIcon; title: string; description: string };

/** Mensagem amigável para telas que ainda não têm conteúdo. */
export function EmptyState({ icon: Icon, title, description }: EmptyStateProps) {
  const { colors } = useTheme();

  return (
    <Card className="items-center gap-3 py-10">
      <View className="h-16 w-16 items-center justify-center rounded-full bg-primary-soft">
        <Icon size={28} color={colors.primaryStrong} strokeWidth={1.75} />
      </View>
      <AppText variant="heading" className="text-center">
        {title}
      </AppText>
      <AppText tone="muted" className="max-w-[280px] text-center">
        {description}
      </AppText>
    </Card>
  );
}
