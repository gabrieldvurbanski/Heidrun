import { Pressable, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';

import { useTheme } from '@/theme/theme-provider';
import { cn } from '@/lib/cn';
import { AppText } from './app-text';

type IconButtonProps = {
  icon: LucideIcon;
  /** Texto lido por leitores de tela (e exibido embaixo, se `showLabel`). */
  label: string;
  showLabel?: boolean;
  onPress?: () => void;
  className?: string;
};

/** Botão redondo com ícone (inspirado nas referências). Área de toque ≥ 48px. */
export function IconButton({ icon: Icon, label, showLabel, onPress, className }: IconButtonProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={cn('items-center gap-2 active:opacity-70', className)}>
      <View className="h-14 w-14 items-center justify-center rounded-full border border-border bg-surface">
        <Icon size={22} color={colors.ink} strokeWidth={1.75} />
      </View>
      {showLabel && (
        <AppText variant="caption" tone="muted" className="font-sans-medium">
          {label}
        </AppText>
      )}
    </Pressable>
  );
}
