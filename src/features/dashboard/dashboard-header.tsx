import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';

function greetingFor(hour: number): string {
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function DashboardHeader({ monthLabel, name }: { monthLabel: string; name?: string | null }) {
  return (
    <View className="flex-row items-center justify-between">
      {/* Configurações ficam na barra de abas embaixo. */}
      <View>
        <AppText variant="label" tone="muted">
          {greetingFor(new Date().getHours())}
          {name ? `, ${name}` : ''}
        </AppText>
        <AppText variant="title">{monthLabel}</AppText>
      </View>
    </View>
  );
}
