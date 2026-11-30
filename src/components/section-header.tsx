import type { ReactNode } from 'react';
import { View } from 'react-native';

import { AppText } from './ui/app-text';

/** Título de uma seção, com espaço para uma ação à direita (link ou seletor). */
export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View className="mb-3 mt-2 min-h-[34px] flex-row items-center justify-between gap-3">
      <AppText variant="heading" className="flex-1">
        {title}
      </AppText>
      {action}
    </View>
  );
}
