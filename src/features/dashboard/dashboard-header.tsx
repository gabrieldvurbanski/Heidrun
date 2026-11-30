import { View } from 'react-native';
import { Bell } from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import { useTheme } from '@/theme/theme-provider';

function greetingFor(hour: number): string {
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function DashboardHeader({ monthLabel }: { monthLabel: string }) {
  const { colors } = useTheme();

  return (
    <View className="flex-row items-center justify-between">
      <View className="flex-row items-center gap-3">
        <View className="h-11 w-11 items-center justify-center rounded-full bg-primary">
          <AppText variant="heading" tone="onPrimary">
            F
          </AppText>
        </View>
        <View>
          <AppText variant="caption" tone="muted">
            {greetingFor(new Date().getHours())}
          </AppText>
          <AppText variant="heading">Resumo de {monthLabel.toLowerCase()}</AppText>
        </View>
      </View>

      <View
        accessibilityRole="button"
        accessibilityLabel="Notificações"
        className="h-11 w-11 items-center justify-center rounded-full border border-border bg-surface">
        <Bell size={20} color={colors.ink} strokeWidth={1.75} />
      </View>
    </View>
  );
}
