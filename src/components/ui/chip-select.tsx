import { Pressable, ScrollView, View } from 'react-native';

import { glass } from '@/theme/palette';
import { AppText } from './app-text';

type Option = { value: string; label: string };

type ChipSelectProps = {
  label: string;
  options: Option[];
  value: string | null;
  onChange: (value: string) => void;
  error?: string;
};

/** Escolha única em "chips" roláveis (categorias, contas). Mais rápido que um menu no celular. */
export function ChipSelect({ label, options, value, onChange, error }: ChipSelectProps) {
  return (
    <View className="gap-1.5">
      <AppText variant="label" tone="muted">
        {label}
      </AppText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-2 pr-5"
        accessibilityRole="radiogroup"
        accessibilityLabel={label}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              className="min-h-[40px] justify-center rounded-full border px-4"
              style={
                selected
                  ? { backgroundColor: '#F5C33B', borderColor: '#F5C33B', boxShadow: glass.liquidPrimary }
                  : { backgroundColor: glass.fill, borderColor: glass.border, boxShadow: glass.innerShadow }
              }>
              <AppText variant="label" tone={selected ? 'onPrimary' : 'default'} className={selected ? 'font-sans-semibold' : ''}>
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
      {error ? (
        <AppText variant="caption" tone="expense">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
