import { Text, type TextProps } from 'react-native';

import { cn } from '@/lib/cn';

/**
 * Texto padrão do app. Use SEMPRE este componente em vez do <Text> puro:
 * ele garante fonte, tamanho e cor consistentes.
 *
 * <AppText variant="title">Relatórios</AppText>
 * <AppText variant="caption" tone="muted">há 2 dias</AppText>
 */

const variants = {
  display: 'font-sans-extrabold text-[40px] leading-[46px] tracking-tight',
  title: 'font-sans-bold text-[26px] leading-[32px] tracking-tight',
  heading: 'font-sans-bold text-lg leading-6',
  body: 'font-sans text-base leading-6',
  bodyStrong: 'font-sans-semibold text-base leading-6',
  label: 'font-sans-semibold text-sm leading-5',
  caption: 'font-sans text-xs leading-4',
} as const;

const tones = {
  default: 'text-ink',
  muted: 'text-ink-muted',
  primary: 'text-primary-strong',
  onPrimary: 'text-on-primary',
  income: 'text-income',
  expense: 'text-expense',
  inverse: 'text-bg', // texto claro sobre fundo escuro (ex.: pílula selecionada)
} as const;

export type AppTextProps = TextProps & {
  variant?: keyof typeof variants;
  tone?: keyof typeof tones;
  className?: string;
};

export function AppText({ variant = 'body', tone = 'default', className, ...props }: AppTextProps) {
  return <Text className={cn(variants[variant], tones[tone], className)} {...props} />;
}
