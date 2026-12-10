import { TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme/theme-provider';
import { AppText } from './app-text';
import { Glass } from './glass';

import { palette } from '@/theme/palette';
type TextFieldProps = TextInputProps & {
  label: string;
  /** Mensagem de erro: aparece embaixo e deixa a borda vermelha. */
  error?: string;
};

/** Campo de texto de vidro, com rótulo e mensagem de erro. */
export function TextField({ label, error, style, ...props }: TextFieldProps) {
  const { colors } = useTheme();

  return (
    <View className="gap-1.5">
      <AppText variant="label" tone="muted">
        {label}
      </AppText>
      <Glass radius={16} style={error ? { borderColor: colors.expense } : undefined}>
        <TextInput
          placeholderTextColor={palette.placeholder}
          selectionColor={colors.primary}
          className="min-h-[52px] px-4 font-sans text-[16px] text-ink"
          style={[{ outlineStyle: 'none' } as object, style]}
          accessibilityLabel={label}
          {...props}
        />
      </Glass>
      {error ? (
        <AppText variant="caption" tone="expense" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
