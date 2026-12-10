import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenHeader, TOP_GAP } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { PrimaryButton } from '@/components/ui/primary-button';
import { TextField } from '@/components/ui/text-field';
import { friendlyError } from '@/features/finance/api';
import { showToast } from '@/features/feedback/toast';
import { celebrate } from '@/features/heidi/celebrate';
import { useAddMovement, useInvestmentMovements, useInvestments } from '@/features/investments/api';
import { signedAmount } from '@/features/investments/summary';
import { formatBRDate, maskBRDate, parseBRDate, todayISO } from '@/lib/dates';
import { centsFromDigits, formatBRL } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';

import { palette } from '@/theme/palette';
type Action = 'guardar' | 'resgatar' | 'atualizar';

const TEXTS: Record<Action, { title: string; amountLabel: string; button: string }> = {
  guardar: { title: 'Guardar', amountLabel: 'Quanto vai guardar', button: 'Guardar' },
  resgatar: { title: 'Resgatar', amountLabel: 'Quanto vai tirar', button: 'Resgatar' },
  atualizar: { title: 'Atualizar valor', amountLabel: 'Quanto vale hoje', button: 'Atualizar' },
};

/**
 * Guardar, resgatar ou atualizar o valor de uma caixinha/aplicação.
 * /movimentacao?id=...&tipo=guardar|resgatar|atualizar
 */
export default function MovementScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id: string; tipo?: string }>();
  const action: Action = params.tipo === 'resgatar' || params.tipo === 'atualizar' ? params.tipo : 'guardar';
  const texts = TEXTS[action];

  const investments = useInvestments();
  const movements = useInvestmentMovements();
  const add = useAddMovement();
  const investment = investments.data?.find((item) => item.id === params.id);
  const balance = (movements.data ?? [])
    .filter((movement) => movement.investment_id === params.id)
    .reduce((sum, movement) => sum + signedAmount(movement), 0);

  // `null` = ainda não digitou. Em "atualizar", começa mostrando o saldo atual.
  const [draftCents, setDraftCents] = useState<number | null>(null);
  const amount = draftCents ?? (action === 'atualizar' ? balance : 0);
  const [date, setDate] = useState(formatBRDate(todayISO()));
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const difference = amount - balance; // só usado em "atualizar"

  const onSubmit = () => {
    const occurredOn = parseBRDate(date);
    if (!occurredOn) return setError('Data inválida. Use dd/mm/aaaa.');
    if (occurredOn > todayISO()) return setError('A data não pode ser no futuro.');
    if (action !== 'atualizar' && amount <= 0) return setError('Digite um valor maior que zero.');
    if (action === 'resgatar' && amount > balance) return setError(`Dá para resgatar no máximo ${formatBRL(balance)}.`);
    if (action === 'atualizar' && difference === 0) return setError('O valor é igual ao saldo atual. Nada para atualizar.');
    setError(null);

    add.mutate(
      {
        investment_id: params.id,
        type: action === 'guardar' ? 'deposit' : action === 'resgatar' ? 'withdraw' : 'adjust',
        amount_cents: action === 'atualizar' ? difference : amount,
        occurred_on: occurredOn,
        note: note.trim() || null,
      },
      {
        onSuccess: () => {
          // Bateu a meta agora (antes faltava, depois não falta mais)? A Heidi comemora.
          const target = investment?.target_cents ?? 0;
          const added = action === 'resgatar' ? 0 : action === 'atualizar' ? difference : amount;
          if (target > 0 && balance < target && balance + added >= target) {
            celebrate(`Meta batida: ${investment?.name}!`);
          }
          const where = investment?.name ? ` (${investment.name})` : '';
          showToast({
            message:
              action === 'guardar'
                ? `${formatBRL(amount)} guardados${where}.`
                : action === 'resgatar'
                  ? `Resgate de ${formatBRL(amount)} registrado${where}.`
                  : `Valor atualizado para ${formatBRL(amount)}${where}.`,
          });
          router.back();
        },
      },
    );
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + TOP_GAP, paddingBottom: insets.bottom + 32 }}>
        <View className="w-full max-w-[520px] gap-6 self-center px-5">
          <ScreenHeader title={texts.title} />
          {investment && (
            <AppText tone="muted">
              {investment.name} · saldo de {formatBRL(balance)}
            </AppText>
          )}
          {action === 'atualizar' && (
            <AppText tone="muted">
              Abra o app do banco ou da corretora e digite quanto esta aplicação vale hoje. A diferença entra como
              rendimento.
            </AppText>
          )}

          <Glass tint="amber" radius={24} className="gap-1 px-5 py-4">
            <AppText variant="label" style={{ color: palette.onAmberMuted }}>
              {texts.amountLabel}
            </AppText>
            <TextInput
              value={formatBRL(amount)}
              onChangeText={(text) => {
                setDraftCents(centsFromDigits(text));
                setError(null);
              }}
              keyboardType="number-pad"
              selectionColor={colors.primary}
              accessibilityLabel={texts.amountLabel}
              autoFocus
              className="font-display-bold text-[34px] leading-[42px] text-ink"
              style={{ outlineStyle: 'none' } as object}
            />
          </Glass>

          {action === 'atualizar' && difference !== 0 && (
            <AppText tone={difference > 0 ? 'income' : 'expense'} className="font-sans-semibold">
              {difference > 0 ? `Rendeu ${formatBRL(difference)}` : `Desvalorizou ${formatBRL(-difference)}`} desde a última
              atualização.
            </AppText>
          )}
          {action === 'guardar' && (
            <AppText variant="caption" tone="muted">
              Guardar não conta como gasto: o orçamento do mês continua igual.
            </AppText>
          )}

          <TextField
            label="Data"
            value={date}
            onChangeText={(text) => {
              setDate(maskBRDate(text));
              setError(null);
            }}
            placeholder="dd/mm/aaaa"
            keyboardType="number-pad"
            maxLength={10}
          />
          <TextField
            label="Observação (opcional)"
            value={note}
            onChangeText={setNote}
            placeholder={action === 'resgatar' ? 'Ex.: paguei a passagem' : 'Ex.: 13º salário'}
            maxLength={80}
          />

          {(error || add.error) && (
            <AppText tone="expense" accessibilityLiveRegion="polite">
              {error ?? friendlyError(add.error)}
            </AppText>
          )}
          <PrimaryButton
            label={texts.button}
            onPress={onSubmit}
            loading={add.isPending}
            disabled={!investments.data || !movements.data}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
