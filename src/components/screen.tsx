import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_SPACE } from './tab-bar';

/**
 * Estrutura padrão de uma tela:
 * - respeita o "notch" e a barra de status (safe area);
 * - rola o conteúdo e deixa espaço para a barra de abas flutuante;
 * - em telas largas (tablet/computador) centraliza numa coluna de até 520px,
 *   mantendo a experiência de celular, que é o foco do app.
 */
export function Screen({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      className="flex-1 bg-transparent"
      contentContainerStyle={{
        paddingTop: insets.top + 12,
        paddingBottom: insets.bottom + TAB_BAR_SPACE,
      }}
      showsVerticalScrollIndicator={false}>
      <View className="w-full max-w-[520px] gap-7 self-center px-5">{children}</View>
    </ScrollView>
  );
}
