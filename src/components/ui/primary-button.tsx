import { ActivityIndicator, Pressable } from 'react-native';

import { glass, palette } from '@/theme/palette';
import { cn } from '@/lib/cn';
import { AppText } from './app-text';

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  /** 'primary' = gota de mel (ação principal) · 'ghost' = só texto (ação secundária). */
  variant?: 'primary' | 'ghost' | 'danger';
};

export function PrimaryButton({ label, onPress, loading, disabled, variant = 'primary' }: PrimaryButtonProps) {
  const isDisabled = disabled || loading;
  const isPrimary = variant === 'primary';

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      className={cn(
        'min-h-[54px] flex-row items-center justify-center gap-2 rounded-full px-6 active:scale-[0.98]',
        isPrimary && 'bg-primary',
        isDisabled && 'opacity-50',
      )}
      style={isPrimary ? { boxShadow: glass.liquidPrimary } : undefined}>
      {loading && <ActivityIndicator color={isPrimary ? '#1C1A15' : palette.primaryStrong} />}
      <AppText
        variant="bodyStrong"
        tone={isPrimary ? 'onPrimary' : variant === 'danger' ? 'expense' : 'primary'}>
        {label}
      </AppText>
    </Pressable>
  );
}
