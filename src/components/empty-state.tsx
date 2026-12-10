import { View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';

import { useTheme } from '@/theme/theme-provider';
import { AppText } from './ui/app-text';
import { Glass } from './ui/glass';

type EmptyStateProps = { icon: LucideIcon; title: string; description: string };

/** Mensagem amigável para telas que ainda não têm conteúdo. */
export function EmptyState({ icon: Icon, title, description }: EmptyStateProps) {
  const { colors } = useTheme();

  return (
    <Glass className="items-center gap-3 px-6 py-10">
      <Glass tint="amber" radius={999} style={{ width: 64, height: 64, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={26} color={colors.primaryStrong} strokeWidth={1.75} />
      </Glass>
      <AppText variant="heading" className="text-center">
        {title}
      </AppText>
      <View className="max-w-[280px]">
        <AppText tone="muted" className="text-center">
          {description}
        </AppText>
      </View>
    </Glass>
  );
}
