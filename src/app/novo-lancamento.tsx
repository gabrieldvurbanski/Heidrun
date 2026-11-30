import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PencilLine, X } from 'lucide-react-native';

import { EmptyState } from '@/components/empty-state';
import { AppText } from '@/components/ui/app-text';
import { useTheme } from '@/theme/theme-provider';

/** Modal de novo lançamento (formulário entra na Fase 1). */
export default function NewEntryScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  return (
    <View className="flex-1 bg-bg px-5" style={{ paddingTop: insets.top + 16 }}>
      <View className="w-full max-w-[520px] gap-6 self-center">
        <View className="flex-row items-center justify-between">
          <AppText variant="title">Novo lançamento</AppText>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            accessibilityRole="button"
            accessibilityLabel="Fechar"
            className="h-11 w-11 items-center justify-center rounded-full border border-border bg-surface">
            <X size={20} color={colors.ink} />
          </Pressable>
        </View>
        <EmptyState
          icon={PencilLine}
          title="Formulário em breve"
          description="Na Fase 1 este espaço terá valor, categoria, conta e data, com validação."
        />
      </View>
    </View>
  );
}
