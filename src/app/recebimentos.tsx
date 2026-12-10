import { Alert, Platform, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Wallet } from 'lucide-react-native';

import { EmptyState } from '@/components/empty-state';
import { ErrorState, LoadingState } from '@/components/load-state';
import { TOP_GAP } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { IconButton } from '@/components/ui/icon-button';
import { PrimaryButton } from '@/components/ui/primary-button';
import { friendlyError, useRecurringRules, useStopRecurringRule } from '@/features/finance/api';
import { describeSchedule } from '@/features/finance/cards';
import { todayISO } from '@/lib/dates';
import { formatBRL } from '@/lib/money';

import { palette, tint } from '@/theme/palette';
function confirmStop(description: string, onConfirm: () => void) {
  const message = `"${description}" deixa de ser lançado a partir de hoje. O que já entrou continua no extrato.`;
  if (Platform.OS === 'web') {
    if (window.confirm(message)) onConfirm();
    return;
  }
  Alert.alert('Parar de receber?', message, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Parar', style: 'destructive', onPress: onConfirm },
  ]);
}

/** Recebimentos: salário, adiantamento e outras entradas que se repetem todo mês. */
export default function IncomesScreen() {
  const insets = useSafeAreaInsets();
  const rules = useRecurringRules();
  const stop = useStopRecurringRule();
  const today = todayISO();
  const incomes = (rules.data ?? []).filter((rule) => rule.type === 'income' && (!rule.ends_on || rule.ends_on > today));
  const total = incomes.reduce((sum, rule) => sum + rule.amount_cents, 0);

  return (
    <ScrollView contentContainerStyle={{ paddingTop: insets.top + TOP_GAP, paddingBottom: insets.bottom + 32 }}>
      <View className="w-full max-w-[520px] gap-6 self-center px-5">
        <View className="flex-row items-center gap-3">
          <IconButton icon={ChevronLeft} label="Voltar" size="sm" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          <AppText variant="title">Recebimentos</AppText>
        </View>
        <AppText tone="muted">
          Salário, adiantamento, pensão: cadastre cada um com o dia em que cai. O app lança sozinho e as dicas sabem quando o dinheiro entra.
        </AppText>

        {rules.error ? (
          <ErrorState message={friendlyError(rules.error)} onRetry={() => rules.refetch()} />
        ) : !rules.data ? (
          <LoadingState />
        ) : incomes.length === 0 ? (
          <EmptyState icon={Wallet} title="Nenhum recebimento ainda" description="Adicione seu salário e o dia em que ele cai, mesmo que seja num dia útil." />
        ) : (
          <>
            <Glass tint="amber" className="gap-0.5 p-4">
              <AppText variant="caption" style={{ color: palette.onAmberMuted }}>
                Total por mês
              </AppText>
              <AppText variant="amount">{formatBRL(total)}</AppText>
              <AppText variant="caption" style={{ color: palette.onAmberMuted }}>
                As dicas usam este total como a sua renda.
              </AppText>
            </Glass>
            <Glass className="py-1">
              {incomes.map((rule, index) => (
                <View
                  key={rule.id}
                  className="gap-2 px-4 py-3"
                  style={index < incomes.length - 1 ? { borderBottomWidth: 1, borderBottomColor: tint.hairline } : undefined}>
                  <View className="flex-row items-center gap-3">
                    <View className="flex-1">
                      <AppText variant="bodyStrong" numberOfLines={1}>
                        {rule.description}
                      </AppText>
                      <AppText variant="caption" tone="muted">
                        {describeSchedule(rule)}
                      </AppText>
                    </View>
                    <AppText variant="bodyStrong" tone="income" className="tabular-nums">
                      + {formatBRL(rule.amount_cents)}
                    </AppText>
                  </View>
                  <View className="items-start">
                    <PrimaryButton
                      label="Parar de receber"
                      variant="ghost"
                      loading={stop.isPending && stop.variables === rule.id}
                      onPress={() => confirmStop(rule.description, () => stop.mutate(rule.id))}
                    />
                  </View>
                </View>
              ))}
            </Glass>
          </>
        )}

        {stop.error && <AppText tone="expense">{friendlyError(stop.error)}</AppText>}
        <PrimaryButton label="Adicionar recebimento" onPress={() => router.push('/recebimento')} />
        <AppText variant="caption" tone="muted">
          {'"Dia útil" conta de segunda a sexta, pulando os feriados nacionais (Carnaval, Sexta-feira Santa, Corpus Christi e os de data fixa). Feriados da sua cidade ou estado não entram.'}
        </AppText>
      </View>
    </ScrollView>
  );
}
