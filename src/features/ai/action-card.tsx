import { View } from 'react-native';
import { router } from 'expo-router';
import { AlertCircle, CheckCircle2, CircleSlash } from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { PrimaryButton } from '@/components/ui/primary-button';
import { useTheme } from '@/theme/theme-provider';
import type { ActionPlan, ActionStatus, ResolvedAction } from './actions';

/** Onde ver o resultado depois de salvo. */
const WHERE: Record<ActionPlan['kind'], { label: string; href: '/transacoes' | '/investimentos' | '/orcamento' }> = {
  transaction: { label: 'Ver no extrato', href: '/transacoes' },
  'create-investment': { label: 'Ver em Investir', href: '/investimentos' },
  deposit: { label: 'Ver em Investir', href: '/investimentos' },
  budget: { label: 'Ver orçamento', href: '/orcamento' },
};

type ActionCardProps = {
  action: ResolvedAction;
  status: ActionStatus;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * Proposta da Heidi: mostra exatamente o que vai ser salvo e só salva se a pessoa confirmar.
 * Se o app recusou a proposta (ex.: categoria que não existe), explica o motivo.
 */
export function ActionCard({ action, status, error, onConfirm, onCancel }: ActionCardProps) {
  const { colors } = useTheme();

  if (!action.ok) {
    return (
      <Glass radius={20} className="gap-1.5 px-4 py-3" style={{ borderColor: 'rgba(240,120,100,0.35)' }}>
        <View className="flex-row items-center gap-2">
          <AlertCircle size={16} color={colors.expense} />
          <AppText variant="label" className="font-sans-semibold">
            {action.title}: não deu para montar
          </AppText>
        </View>
        <AppText tone="muted">{action.reason}</AppText>
      </Glass>
    );
  }

  const done = status === 'done';
  const cancelled = status === 'cancelled';
  return (
    <Glass
      tint={done ? 'neutral' : 'amber'}
      radius={20}
      className="gap-3 px-4 py-3.5"
      style={{ opacity: cancelled ? 0.6 : 1 }}>
      <View className="flex-row items-center justify-between gap-2">
        <AppText variant="bodyStrong">{action.title}</AppText>
        {done && (
          <View className="flex-row items-center gap-1">
            <CheckCircle2 size={16} color={colors.income} />
            <AppText variant="caption" tone="income" className="font-sans-semibold">
              Salvo
            </AppText>
          </View>
        )}
        {cancelled && (
          <View className="flex-row items-center gap-1">
            <CircleSlash size={16} color={colors.inkMuted} />
            <AppText variant="caption" tone="muted">
              Cancelado
            </AppText>
          </View>
        )}
      </View>

      <View className="gap-1.5">
        {action.fields.map((field) => (
          <View key={field.label} className="flex-row justify-between gap-3">
            <AppText tone="muted">{field.label}</AppText>
            <AppText className="flex-1 text-right font-sans-semibold" numberOfLines={2}>
              {field.value}
            </AppText>
          </View>
        ))}
      </View>

      {error && (
        <AppText tone="expense" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      )}

      {(status === 'pending' || status === 'running' || status === 'failed') && (
        <View className="flex-row gap-2">
          <View className="flex-1">
            <PrimaryButton label="Cancelar" variant="ghost" onPress={onCancel} disabled={status === 'running'} />
          </View>
          <View className="flex-1">
            <PrimaryButton
              label={status === 'failed' ? 'Tentar de novo' : 'Confirmar'}
              onPress={onConfirm}
              loading={status === 'running'}
            />
          </View>
        </View>
      )}
      {status === 'pending' && (
        <AppText variant="caption" tone="muted">
          Confira antes: a Heidi é uma IA e pode errar. Para mudar algo, toque em Cancelar e peça de novo, ou use o botão +.
        </AppText>
      )}
      {done && (
        <PrimaryButton label={WHERE[action.plan.kind].label} variant="ghost" onPress={() => router.push(WHERE[action.plan.kind].href)} />
      )}
    </Glass>
  );
}
