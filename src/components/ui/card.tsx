import { View, type ViewProps } from 'react-native';

import { cn } from '@/lib/cn';

/** Caixa branca arredondada com borda suave — o bloco básico das telas. */
export function Card({ className, ...props }: ViewProps & { className?: string }) {
  return (
    <View className={cn('rounded-card border border-border bg-surface p-5', className)} {...props} />
  );
}
