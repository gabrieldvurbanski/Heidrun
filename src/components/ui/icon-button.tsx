import { Pressable } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';

import { useTheme } from '@/theme/theme-provider';
import { cn } from '@/lib/cn';
import { AppText } from './app-text';
import { Glass } from './glass';

type IconButtonProps = {
  icon: LucideIcon;
  /** Texto lido por leitores de tela (e exibido embaixo, se `showLabel`). */
  label: string;
  showLabel?: boolean;
  size?: 'md' | 'sm';
  onPress?: () => void;
  className?: string;
};

/** Botão redondo de vidro com ícone. Área de toque ≥ 44px. */
export function IconButton({ icon: Icon, label, showLabel, size = 'md', onPress, className }: IconButtonProps) {
  const { colors } = useTheme();
  const diameter = size === 'md' ? 56 : 44;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={cn('items-center gap-2 active:scale-95 active:opacity-80', className)}>
      <Glass radius={diameter / 2} style={{ width: diameter, height: diameter, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={size === 'md' ? 22 : 20} color={colors.ink} strokeWidth={1.75} />
      </Glass>
      {showLabel && (
        <AppText variant="caption" tone="muted" className="font-sans-medium">
          {label}
        </AppText>
      )}
    </Pressable>
  );
}
