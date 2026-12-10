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
  // Sora: só para valores em destaque (o número que a pessoa veio ver)
  display: 'font-display-bold text-[40px] leading-[46px] tracking-[-1.2px]',
  amount: 'font-display text-xl leading-7 tracking-[-0.4px]',
  // Geist: toda a interface
  title: 'font-sans-bold text-[26px] leading-[32px] tracking-[-0.6px]',
  heading: 'font-sans-semibold text-[17px] leading-6 tracking-[-0.2px]',
  body: 'font-sans text-[15px] leading-[22px]',
  bodyStrong: 'font-sans-semibold text-[15px] leading-[22px]',
  label: 'font-sans-medium text-sm leading-5',
  caption: 'font-sans text-xs leading-4',
} as const;

const tones = {
  default: 'text-ink',
  muted: 'text-ink-muted',
  // Âmbar ESCURO: o amarelo mel não dá para ler como texto sobre branco.
  primary: 'text-primary-strong',
  onPrimary: 'text-on-primary',
  income: 'text-income',
  expense: 'text-expense',
} as const;

export type AppTextProps = TextProps & {
  variant?: keyof typeof variants;
  tone?: keyof typeof tones;
  className?: string;
};

export function AppText({ variant = 'body', tone = 'default', className, ...props }: AppTextProps) {
  return <Text className={cn(variants[variant], tones[tone], className)} {...props} />;
}
