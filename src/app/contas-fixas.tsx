import { Alert, Platform, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Repeat } from 'lucide-react-native';

import { TOP_GAP } from '@/components/screen';
import { EmptyState } from '@/components/empty-state';
import { ErrorState, LoadingState } from '@/components/load-state';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { IconButton } from '@/components/ui/icon-button';
import { PrimaryButton } from '@/components/ui/primary-button';
import { friendlyError, useAccounts, useCreditCards, useRecurringRules, useStopRecurringRule } from '@/features/finance/api';
import { describeSchedule } from '@/features/finance/cards';
import type { RecurringRule } from '@/lib/database.types';
import { formatShortDate, todayISO } from '@/lib/dates';
import { formatBRL } from '@/lib/money';

import { palette, tint } from '@/theme/palette';
function confirmStop(description: string, onConfirm: () => void) {
  const message = `"${description}" deixa de ser lançada a partir de hoje. O que já foi lançado continua no extrato.`;
  if (Platform.OS === 'web') {
    if (window.confirm(message)) onConfirm();
    return;
  }
  Alert.alert('Parar de repetir?', message, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Parar', style: 'destructive', onPress: onConfirm },
  ]);
}

/** Contas fixas: o que o app lança sozinho todo mês. */
export default function FixedBillsScreen() {
  const insets = useSafeAreaInsets();
  const rules = useRecurringRules();
  const accounts = useAccounts();
  const stop = useStopRecurringRule();
  const cards = useCreditCards();

  const today = todayISO();
  const isActive = (rule: RecurringRule) => !rule.ends_on || rule.ends_on > today;
  // Esta tela mostra os GASTOS fixos; recebimentos têm a tela deles.
  const expenses = (rules.data ?? []).filter((rule) => rule.type === 'expense');
  const active = expenses.filter(isActive);
  const ended = expenses.filter((rule) => !isActive(rule));
  const monthlyExpenses = active.filter((rule) => rule.type === 'expense').reduce((sum, rule) => sum + rule.amount_cents, 0);
  const paidWith = (rule: RecurringRule) =>
    (rule.credit_card_id && cards.data?.find((card) => card.id === rule.credit_card_id)?.name) ||
    accounts.data?.find((account) => account.id === rule.account_id)?.name ||
    'Conta';

  return (
    <ScrollView contentContainerStyle={{ paddingTop: insets.top + TOP_GAP, paddingBottom: insets.bottom + 32 }}>
      <View className="w-full max-w-[520px] gap-6 self-center px-5">
        <View className="flex-row items-center gap-3">
          <IconButton icon={ChevronLeft} label="Voltar" size="sm" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          <AppText variant="title">Contas fixas</AppText>
        </View>
        <AppText tone="muted">
          Gastos que se repetem todo mês. O app lança sozinho no dia certo, e o reservatório já desconta o que ainda vai vencer.
        </AppText>

        {rules.error ? (
          <ErrorState message={friendlyError(rules.error)} onRetry={() => rules.refetch()} />
        ) : !rules.data ? (
          <LoadingState />
        ) : active.length === 0 ? (
          <EmptyState
            icon={Repeat}
            title="Nenhuma conta fixa ainda"
            description="Aluguel, luz, internet, assinaturas: cadastre uma vez e o app lança todo mês."
          />
        ) : (
          <>
            <Glass tint="amber" className="gap-0.5 p-4">
              <AppText variant="caption" style={{ color: palette.onAmberMuted }}>
                Gastos fixos por mês
              </AppText>
              <AppText variant="amount">{formatBRL(monthlyExpenses)}</AppText>
            </Glass>
            <Glass className="py-1">
              {active.map((rule, index) => (
                <View
                  key={rule.id}
                  className="gap-3 px-4 py-3"
                  style={index < active.length - 1 ? { borderBottomWidth: 1, borderBottomColor: tint.hairline } : undefined}>
                  <View className="flex-row items-center gap-3">
                    <View className="flex-1">
                      <AppText variant="bodyStrong" numberOfLines={1}>
                        {rule.description}
                      </AppText>
                      <AppText variant="caption" tone="muted">
                        {describeSchedule(rule)} · {paidWith(rule)}
                      </AppText>
                    </View>
                    <AppText variant="bodyStrong" tone={rule.type === 'income' ? 'income' : 'expense'} className="tabular-nums">
                      {rule.type === 'income' ? '+ ' : '− '}
                      {formatBRL(rule.amount_cents)}
                    </AppText>
                  </View>
                  <View className="items-start">
                    <PrimaryButton
                      label="Parar de repetir"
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

        <PrimaryButton
          label="Nova conta fixa"
          onPress={() => router.push({ pathname: '/novo-lancamento', params: { repetir: 'mensal' } })}
        />

        {ended.length > 0 && (
          <View className="gap-2">
            <AppText variant="label" tone="muted">
              Encerradas
            </AppText>
            {ended.map((rule) => (
              <AppText key={rule.id} variant="caption" tone="muted">
                {rule.description} · {formatBRL(rule.amount_cents)} · parou em {formatShortDate(rule.ends_on!)}
              </AppText>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
