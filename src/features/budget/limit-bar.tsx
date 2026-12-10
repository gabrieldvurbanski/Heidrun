import { View } from 'react-native';
import { AlertTriangle, CheckCircle2, OctagonAlert } from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import { formatBRL, formatPercent } from '@/lib/money';
import { palette } from '@/theme/palette';
import type { LimitStatus } from './category-limits';

/**
 * Situação do limite: a cor SEMPRE vem com ícone e palavra (nunca só a cor),
 * para quem tem daltonismo ou está com o brilho da tela baixo.
 */
export const STATUS: Record<LimitStatus, { label: string; color: string; Icon: typeof CheckCircle2 }> = {
  ok: { label: 'Dentro', color: palette.income, Icon: CheckCircle2 },
  atencao: { label: 'Atenção', color: palette.primaryStrong, Icon: AlertTriangle },
  estourou: { label: 'Estourou', color: palette.expense, Icon: OctagonAlert },
};

/** `label` troca o texto padrão (ex.: no formulário, antes de salvar: "Vai estourar"). */
export function StatusTag({ status, label: customLabel }: { status: LimitStatus; label?: string }) {
  const { label: defaultLabel, color, Icon } = STATUS[status];
  const label = customLabel ?? defaultLabel;
  return (
    <View className="flex-row items-center gap-1">
      <Icon size={14} color={color} strokeWidth={2.4} />
      <AppText variant="caption" className="font-sans-semibold" style={{ color }}>
        {label}
      </AppText>
    </View>
  );
}

type LimitBarProps = { name: string; spentCents: number; limitCents: number; status: LimitStatus };

/** Uma categoria com limite: nome, situação, barra e "R$ gasto de R$ limite". */
export function LimitBar({ name, spentCents, limitCents, status }: LimitBarProps) {
  const ratio = spentCents / limitCents;
  return (
    <View
      className="gap-1.5"
      accessible
      accessibilityLabel={`${name}: ${formatBRL(spentCents)} de ${formatBRL(limitCents)}, ${formatPercent(ratio)}. ${STATUS[status].label}.`}>
      <View className="flex-row items-center justify-between gap-2">
        <AppText variant="label" className="flex-1 font-sans-semibold" numberOfLines={1}>
          {name}
        </AppText>
        <StatusTag status={status} />
      </View>
      <View className="h-2 overflow-hidden rounded-full" style={{ backgroundColor: palette.surfaceMuted }}>
        <View
          className="h-full rounded-full"
          style={{ width: `${Math.min(ratio, 1) * 100}%`, backgroundColor: STATUS[status].color }}
        />
      </View>
      <AppText variant="caption" tone="muted">
        {formatBRL(spentCents)} de {formatBRL(limitCents)} · {formatPercent(ratio)}
        {status === 'estourou' ? ` · ${formatBRL(spentCents - limitCents)} acima` : ` · restam ${formatBRL(limitCents - spentCents)}`}
      </AppText>
    </View>
  );
}
