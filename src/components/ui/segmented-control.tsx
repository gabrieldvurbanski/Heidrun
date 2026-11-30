import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';
import { AppText } from './app-text';

type SegmentedControlProps<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** Seletor em "pílula" (ex.: Mês | Ano), como na referência. */
export function SegmentedControl<T extends string>({ options, value, onChange }: SegmentedControlProps<T>) {
  return (
    <View className="flex-row rounded-full bg-surface-muted p-1" accessibilityRole="tablist">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            className={cn('rounded-full px-4 py-1.5', selected && 'bg-ink')}>
            <AppText variant="label" tone={selected ? 'inverse' : 'muted'}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
