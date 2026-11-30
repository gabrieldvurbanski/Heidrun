import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '@/theme/theme-provider';
import { AppText } from './ui/app-text';
import { Glass } from './ui/glass';
import { PrimaryButton } from './ui/primary-button';

/** Enquanto os dados chegam. */
export function LoadingState() {
  const { colors } = useTheme();
  return (
    <Glass className="items-center gap-3 py-12">
      <ActivityIndicator color={colors.primary} />
      <AppText tone="muted">Carregando seus dados…</AppText>
    </Glass>
  );
}

/** Quando a busca falha: diz o problema e oferece tentar de novo. */
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Glass className="gap-4 p-5">
      <View className="gap-1">
        <AppText variant="heading">Não deu para carregar</AppText>
        <AppText tone="muted">{message}</AppText>
      </View>
      <PrimaryButton label="Tentar de novo" variant="ghost" onPress={onRetry} />
    </Glass>
  );
}
