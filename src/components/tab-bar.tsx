import type { ComponentRef, RefObject } from 'react';
import { Pressable, View } from 'react-native';
import { Link } from 'expo-router';
import type { TabListProps, TabTriggerSlotProps } from 'expo-router/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plus, type LucideIcon } from 'lucide-react-native';

import { glass } from '@/theme/palette';
import { useTheme } from '@/theme/theme-provider';
import { AppText } from './ui/app-text';
import { Glass } from './ui/glass';

/** Espaço que as telas reservam no fim da rolagem para a barra não cobrir conteúdo. */
export const TAB_BAR_SPACE = 116;

type FloatingTabBarProps = TabListProps & {
  /** Conteúdo que passa por trás da barra (necessário para o desfoque no Android). */
  blurTarget?: RefObject<ComponentRef<typeof View> | null>;
};

/**
 * Barra de abas flutuante de vidro. É o lugar onde o desfoque real tem função:
 * a lista rola por baixo dela e continua legível através do vidro.
 */
export function FloatingTabBar({ children, style, blurTarget, ...props }: FloatingTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      {...props}
      pointerEvents="box-none"
      className="absolute inset-x-0 bottom-0 px-4"
      // O TabList injeta um estilo de linha; forçamos coluna centralizada depois dele.
      style={[style, { flexDirection: 'column', alignItems: 'center', paddingBottom: Math.max(insets.bottom, 12) }]}>
      <Glass
        blur
        blurTarget={blurTarget}
        radius={999}
        className="w-full max-w-[440px]"
        style={{ backgroundColor: 'rgba(255, 255, 255, 0.86)', boxShadow: `${glass.innerShadow}, ${glass.dropShadow}` }}>
        <View className="flex-row items-center justify-between px-2 py-2">{children}</View>
      </Glass>
    </View>
  );
}

// `ref` fica fora da tipagem porque o tipo do Expo Router ainda diverge do React Native 0.88.
// Em tempo de execução ele continua sendo repassado normalmente pelo `...props`.
type TabBarButtonProps = Omit<TabTriggerSlotProps, 'ref'> & {
  icon: LucideIcon;
  /** Nome curto que aparece embaixo do ícone (cabe ~8 letras). */
  label: string;
  /** Nome completo lido pelo leitor de tela (padrão: o mesmo do `label`). */
  fullLabel?: string;
};

/** Um item da barra. O ativo vira uma "bolha" de vidro com luz âmbar por dentro. */
export function TabBarButton({ icon: Icon, label, fullLabel, isFocused, ...props }: TabBarButtonProps) {
  const { colors } = useTheme();
  const color = isFocused ? colors.primaryStrong : colors.inkMuted;

  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={fullLabel ?? label}
      accessibilityState={{ selected: isFocused }}
      className="min-h-[54px] flex-1 active:opacity-70">
      <View
        className="flex-1 flex-col items-center justify-center gap-1 rounded-full"
        style={
          isFocused
            ? { backgroundColor: 'rgba(245, 195, 59, 0.22)', boxShadow: glass.innerShadowAmber }
            : undefined
        }>
        <Icon size={21} strokeWidth={isFocused ? 2.1 : 1.75} color={color} />
        <AppText variant="caption" numberOfLines={1} className="font-sans-medium text-[10px]" style={{ color }}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

/** Botão central "+": uma gota de mel líquida (brilho + reflexo + fundo mais escuro). */
export function NewEntryButton() {
  const { colors } = useTheme();

  return (
    <Link href="/gastei" asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Gastei: registrar um gasto"
        className="mx-1.5 h-14 w-14 items-center justify-center rounded-full bg-primary active:scale-95"
        style={{ boxShadow: glass.liquidPrimary }}>
        <Plus size={26} strokeWidth={2.5} color={colors.onPrimary} />
      </Pressable>
    </Link>
  );
}
