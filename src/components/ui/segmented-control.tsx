import { Pressable, View } from 'react-native';

import { glass } from '@/theme/palette';
import { AppText } from './app-text';
import { Glass } from './glass';

type SegmentedControlProps<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** Seletor em "pílula" de vidro (ex.: Mês | Ano). A opção ativa é uma gota âmbar. */
export function SegmentedControl<T extends string>({ options, value, onChange }: SegmentedControlProps<T>) {
  return (
    <Glass radius={999} className="p-1">
      <View className="flex-row" accessibilityRole="tablist">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              className="min-h-[34px] justify-center rounded-full px-4"
              style={selected ? { backgroundColor: '#F5C33B', boxShadow: glass.liquidPrimary } : undefined}>
              <AppText variant="label" tone={selected ? 'onPrimary' : 'muted'} className={selected ? 'font-sans-semibold' : ''}>
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </Glass>
  );
}
