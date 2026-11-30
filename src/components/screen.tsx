import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';

import { AppearList } from './appear';
import { TAB_BAR_SPACE } from './tab-bar';
import { AppText } from './ui/app-text';
import { IconButton } from './ui/icon-button';

/** Espaço entre a barra do relógio/bateria e o início do conteúdo (todas as telas usam). */
export const TOP_GAP = 24;

/**
 * Estrutura padrão de uma tela:
 * - respeita o "notch" e a barra de status (safe area);
 * - rola o conteúdo e deixa espaço para a barra de abas flutuante;
 * - em telas largas (tablet/computador) centraliza numa coluna de até 520px,
 *   mantendo a experiência de celular, que é o foco do app.
 */
type ScreenProps = {
  children: ReactNode;
  /** Tela aberta por cima das abas (sem a barra embaixo): reserva menos espaço no fim. */
  stacked?: boolean;
};

export function Screen({ children, stacked }: ScreenProps) {
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      className="flex-1 bg-transparent"
      contentContainerStyle={{
        paddingTop: insets.top + TOP_GAP,
        paddingBottom: insets.bottom + (stacked ? 32 : TAB_BAR_SPACE),
      }}
      showsVerticalScrollIndicator={false}>
      <View className="w-full max-w-[520px] gap-7 self-center px-5">
        {/* As seções entram em cascata, subindo de leve. */}
        <AppearList>{children}</AppearList>
      </View>
    </ScrollView>
  );
}

/** Título da tela com o botão de voltar (telas abertas pelos atalhos). */
export function ScreenHeader({ title }: { title: string }) {
  return (
    <View className="flex-row items-center gap-3">
      <IconButton
        icon={ChevronLeft}
        label="Voltar"
        size="sm"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
      <AppText variant="title">{title}</AppText>
    </View>
  );
}
