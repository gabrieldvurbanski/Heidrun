import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenHeader, TOP_GAP } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { PrimaryButton } from '@/components/ui/primary-button';
import { useSession } from '@/features/auth/session-provider';
import { ErrorState, LoadingState } from '@/components/load-state';
import { LimitsEditor } from '@/features/budget/limits-editor';
import { friendlyError, useCategories, useSaveBudget, useSettings, useTransactionsBetween } from '@/features/finance/api';
import { monthEnd, monthStart, todayISO } from '@/lib/dates';
import { suggestedBudgetCents } from '@/features/profile/goals';
import { centsFromDigits, formatBRL } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';

import { palette } from '@/theme/palette';
/** Orçamento: o máximo que a pessoa quer gastar por mês e os limites por categoria. */
export default function BudgetScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { session } = useSession();
  const settings = useSettings();
  const saveBudget = useSaveBudget();
  const today = todayISO();
  // Mês atual (progresso) + 3 anteriores (sugestão de limite pela média).
  const transactions = useTransactionsBetween(monthStart(today, -3), monthEnd(today));
  const categories = useCategories();

  const savedBudget = settings.data?.monthly_budget_cents ?? 0;
  // Rascunho: `null` = a pessoa ainda não editou, então mostramos o valor salvo.
  const [draftCents, setDraftCents] = useState<number | null>(null);
  const budgetCents = draftCents ?? savedBudget;
  const [saved, setSaved] = useState(false);
  const income = settings.data?.monthly_income_cents ?? 0;
  const suggestion = income > 0 ? suggestedBudgetCents(income) : 0;

  const onSave = () => {
    if (!session) return;
    setSaved(false);
    saveBudget.mutate(
      { userId: session.user.id, cents: budgetCents > 0 ? budgetCents : null },
      {
        onSuccess: () => {
          setDraftCents(null);
          setSaved(true);
        },
      },
    );
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + TOP_GAP, paddingBottom: insets.bottom + 32 }}>
        <View className="w-full max-w-[520px] gap-7 self-center px-5">
          <ScreenHeader title="Orçamento" />

          <View className="gap-3">
            <AppText tone="muted">
              O máximo que você quer gastar por mês. É ele que enche o reservatório da tela inicial. Deixe zerado para não usar.
            </AppText>
            <Glass tint="amber" radius={24} className="gap-1 px-5 py-4">
              <AppText variant="label" style={{ color: palette.onAmberMuted }}>
                Limite mensal
              </AppText>
              <TextInput
                value={formatBRL(budgetCents)}
                onChangeText={(text) => {
                  setDraftCents(centsFromDigits(text));
                  setSaved(false);
                }}
                keyboardType="number-pad"
                selectionColor={colors.primary}
                accessibilityLabel="Limite mensal"
                editable={!settings.isPending}
                className="font-display-bold text-[34px] leading-[42px] text-ink"
                style={{ outlineStyle: 'none' } as object}
              />
            </Glass>
            {suggestion > 0 && budgetCents !== suggestion && (
              <PrimaryButton
                label={`Usar sugestão: ${formatBRL(suggestion)} (80% da renda)`}
                variant="ghost"
                onPress={() => {
                  setDraftCents(suggestion);
                  setSaved(false);
                }}
              />
            )}
            {saveBudget.error && <AppText tone="expense">{friendlyError(saveBudget.error)}</AppText>}
            {saved && (
              <AppText tone="income" accessibilityLiveRegion="polite">
                Orçamento salvo.
              </AppText>
            )}
            <PrimaryButton
              label="Salvar orçamento"
              onPress={onSave}
              loading={saveBudget.isPending}
              disabled={settings.isPending || budgetCents === savedBudget}
            />
          </View>

          <View className="gap-3">
            <AppText variant="heading">Limites por categoria</AppText>
            {transactions.error || categories.error ? (
              <ErrorState
                message={friendlyError(transactions.error ?? categories.error)}
                onRetry={() => {
                  transactions.refetch();
                  categories.refetch();
                }}
              />
            ) : !transactions.data || !categories.data ? (
              <LoadingState />
            ) : (
              <LimitsEditor
                categories={categories.data}
                transactions={transactions.data}
                budgetCents={settings.data?.monthly_budget_cents ?? null}
                today={today}
              />
            )}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
