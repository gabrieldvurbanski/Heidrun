import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';

import { TOP_GAP } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { IconButton } from '@/components/ui/icon-button';
import { PrimaryButton } from '@/components/ui/primary-button';
import { useSession } from '@/features/auth/session-provider';
import { friendlyError, useSaveBudget, useSettings } from '@/features/finance/api';
import { GOALS } from '@/features/profile/goals';
import { formatBRDate } from '@/lib/dates';
import { centsFromDigits, formatBRL } from '@/lib/money';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme/theme-provider';

/** Ajustes: orçamento mensal e conta. */
export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { session } = useSession();
  const settings = useSettings();
  const saveBudget = useSaveBudget();

  const savedBudget = settings.data?.monthly_budget_cents ?? 0;
  // Rascunho: `null` = a pessoa ainda não editou, então mostramos o valor salvo.
  const [draftCents, setDraftCents] = useState<number | null>(null);
  const budgetCents = draftCents ?? savedBudget;
  const [saved, setSaved] = useState(false);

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
          <View className="flex-row items-center gap-3">
            <IconButton icon={ChevronLeft} label="Voltar" size="sm" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
            <AppText variant="title">Ajustes</AppText>
          </View>

          <View className="gap-3">
            <AppText variant="heading">Seu perfil</AppText>
            <Glass className="gap-3 p-4">
              <ProfileLine label="Nome" value={settings.data?.display_name} />
              <ProfileLine label="Aniversário" value={settings.data?.birth_date ? formatBRDate(settings.data.birth_date) : null} />
              <ProfileLine
                label="Renda mensal"
                value={settings.data?.monthly_income_cents ? formatBRL(settings.data.monthly_income_cents) : null}
              />
              <ProfileLine
                label="Objetivos"
                value={
                  GOALS.filter((goal) => settings.data?.goals.includes(goal.id))
                    .map((goal) => goal.label)
                    .join(' · ') || null
                }
              />
            </Glass>
            <PrimaryButton
              label="Editar perfil"
              variant="ghost"
              onPress={() => router.push({ pathname: '/perfil', params: { editar: '1' } })}
            />
          </View>

          <View className="gap-3">
            <AppText variant="heading">Orçamento do mês</AppText>
            <AppText tone="muted">
              O máximo que você quer gastar por mês. É ele que enche o reservatório da tela inicial. Deixe zerado para não usar.
            </AppText>
            <Glass tint="amber" radius={24} className="gap-1 px-5 py-4">
              <AppText variant="label" style={{ color: '#E6DABD' }}>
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
            <AppText variant="heading">Recebimentos</AppText>
            <AppText tone="muted">Salário e outras entradas, com o dia em que caem (dia fixo ou dia útil).</AppText>
            <PrimaryButton label="Ver recebimentos" variant="ghost" onPress={() => router.push('/recebimentos')} />
          </View>

          <View className="gap-3">
            <AppText variant="heading">Cartões de crédito</AppText>
            <AppText tone="muted">Até 7 cartões, com fechamento e vencimento. Compras contam no mês da fatura.</AppText>
            <PrimaryButton label="Ver cartões" variant="ghost" onPress={() => router.push('/cartoes')} />
          </View>

          <View className="gap-3">
            <AppText variant="heading">Contas fixas</AppText>
            <AppText tone="muted">Aluguel, assinaturas, salário: o que o app lança sozinho todo mês.</AppText>
            <PrimaryButton label="Ver contas fixas" variant="ghost" onPress={() => router.push('/contas-fixas')} />
          </View>

          <View className="gap-3">
            <AppText variant="heading">Conta</AppText>
            <Glass className="gap-1 p-4">
              <AppText variant="caption" tone="muted">
                Conectado como
              </AppText>
              <AppText variant="bodyStrong" numberOfLines={1}>
                {session?.user.email ?? '—'}
              </AppText>
            </Glass>
            <PrimaryButton label="Sair da conta" variant="danger" onPress={() => supabase.auth.signOut()} />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ProfileLine({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <View className="gap-0.5">
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
      <AppText variant="bodyStrong">{value || '—'}</AppText>
    </View>
  );
}
