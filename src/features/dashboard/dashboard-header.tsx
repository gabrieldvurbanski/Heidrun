import { View } from 'react-native';
import { router } from 'expo-router';
import { Settings2 } from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';

function greetingFor(hour: number): string {
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function DashboardHeader({ monthLabel }: { monthLabel: string }) {
  return (
    <View className="flex-row items-center justify-between">
      <View>
        <AppText variant="label" tone="muted">
          {greetingFor(new Date().getHours())}
        </AppText>
        <AppText variant="title">{monthLabel}</AppText>
      </View>
      <IconButton icon={Settings2} label="Ajustes" size="sm" onPress={() => router.push('/ajustes')} />
    </View>
  );
}
