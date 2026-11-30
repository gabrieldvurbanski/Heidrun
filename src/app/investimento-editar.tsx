import { useEffect } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { ScreenHeader, TOP_GAP } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';
import { ChipSelect } from '@/components/ui/chip-select';
import { Glass } from '@/components/ui/glass';
import { PrimaryButton } from '@/components/ui/primary-button';
import { TextField } from '@/components/ui/text-field';
import { friendlyError } from '@/features/finance/api';
import { useInvestments, useSaveInvestment } from '@/features/investments/api';
import { INVESTMENT_KINDS, KIND_ORDER } from '@/features/investments/kinds';
import type { InvestmentKind } from '@/lib/database.types';
import { formatBRDate, maskBRDate, parseBRDate, todayISO } from '@/lib/dates';
import { centsFromDigits, formatBRL } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';

const schema = z
  .object({
    name: z.string().trim().min(1, 'Dê um nome, como "Viagem" ou "CDB Inter".').max(40, 'Use no máximo 40 caracteres.'),
    kind: z.enum(KIND_ORDER as [InvestmentKind, ...InvestmentKind[]]),
    openingCents: z.number().int().min(0),
    targetCents: z.number().int().min(0),
    targetDate: z.string(),
  })
  .superRefine((values, ctx) => {
    if (!values.targetDate) return;
    const iso = parseBRDate(values.targetDate);
    if (!iso) ctx.addIssue({ code: 'custom', path: ['targetDate'], message: 'Data inválida. Use dd/mm/aaaa.' });
    else if (iso < todayISO()) ctx.addIssue({ code: 'custom', path: ['targetDate'], message: 'Escolha uma data a partir de hoje.' });
    if (values.targetCents === 0) {
      ctx.addIssue({ code: 'custom', path: ['targetCents'], message: 'Para usar uma data, diga quanto quer juntar.' });
    }
  });
type FormValues = z.infer<typeof schema>;

/** Criar (/investimento-editar) ou editar (/investimento-editar?id=...) uma caixinha ou aplicação. */
export default function InvestmentFormScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const investments = useInvestments();
  const save = useSaveInvestment();
  const editing = investments.data?.find((investment) => investment.id === id);

  const { control, handleSubmit, reset, formState } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', kind: 'caixinha', openingCents: 0, targetCents: 0, targetDate: '' },
  });
  const kind = useWatch({ control, name: 'kind' });
  const isBox = kind === 'caixinha';

  // Ao editar, preenche com o que está salvo.
  useEffect(() => {
    if (editing) {
      reset({
        name: editing.name,
        kind: editing.kind,
        openingCents: 0,
        targetCents: editing.target_cents ?? 0,
        targetDate: editing.target_date ? formatBRDate(editing.target_date) : '',
      });
    }
  }, [editing, reset]);

  const onSubmit = handleSubmit(async (values) => {
    await save.mutateAsync({
      id,
      name: values.name,
      kind: values.kind,
      target_cents: values.targetCents > 0 ? values.targetCents : null,
      target_date: values.targetDate ? parseBRDate(values.targetDate) : null,
      openingCents: id ? undefined : values.openingCents,
    });
    router.back();
  });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + TOP_GAP, paddingBottom: insets.bottom + 32 }}>
        <View className="w-full max-w-[520px] gap-6 self-center px-5">
          <ScreenHeader title={id ? 'Editar' : isBox ? 'Nova caixinha' : 'Nova aplicação'} />

          <Controller
            control={control}
            name="kind"
            render={({ field }) => (
              <View className="gap-1.5">
                <ChipSelect
                  label="O que é"
                  options={KIND_ORDER.map((value) => ({ value, label: INVESTMENT_KINDS[value].label }))}
                  value={field.value}
                  onChange={field.onChange}
                />
                <AppText variant="caption" tone="muted">
                  {INVESTMENT_KINDS[field.value].hint}.
                </AppText>
              </View>
            )}
          />

          <Controller
            control={control}
            name="name"
            render={({ field }) => (
              <TextField
                label="Nome"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                placeholder={isBox ? 'Ex.: Viagem, Reserva de emergência' : 'Ex.: CDB Inter, Tesouro Selic'}
                maxLength={40}
                error={formState.errors.name?.message}
              />
            )}
          />

          {!id && (
            <Controller
              control={control}
              name="openingCents"
              render={({ field }) => (
                <MoneyField
                  label={isBox ? 'Já tem algo guardado? (opcional)' : 'Quanto tem aplicado hoje? (opcional)'}
                  value={field.value}
                  onChange={field.onChange}
                />
              )}
            />
          )}

          <View className="gap-3">
            <AppText variant="heading">Objetivo (opcional)</AppText>
            <AppText tone="muted">
              {isBox
                ? 'Quanto quer juntar e até quando. O app calcula quanto guardar por mês.'
                : 'Se esta aplicação tem um objetivo, o app acompanha quanto falta.'}
            </AppText>
            <Controller
              control={control}
              name="targetCents"
              render={({ field }) => (
                <MoneyField
                  label="Quero juntar (opcional)"
                  value={field.value}
                  onChange={field.onChange}
                  error={formState.errors.targetCents?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="targetDate"
              render={({ field }) => (
                <TextField
                  label="Até quando (opcional)"
                  value={field.value}
                  onChangeText={(text) => field.onChange(maskBRDate(text))}
                  onBlur={field.onBlur}
                  placeholder="dd/mm/aaaa"
                  keyboardType="number-pad"
                  maxLength={10}
                  error={formState.errors.targetDate?.message}
                />
              )}
            />
          </View>

          {save.error && <AppText tone="expense">{friendlyError(save.error)}</AppText>}
          <PrimaryButton label={id ? 'Salvar' : 'Criar'} onPress={() => onSubmit()} loading={save.isPending} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Campo de dinheiro no estilo "caixa eletrônico": digita só números. */
function MoneyField({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: number;
  onChange: (cents: number) => void;
  error?: string;
}) {
  const { colors } = useTheme();
  return (
    <View className="gap-1.5">
      <Glass radius={16} className="gap-0.5 px-4 py-2" style={error ? { borderColor: colors.expense } : undefined}>
        <AppText variant="label" tone="muted">
          {label}
        </AppText>
        <TextInput
          value={formatBRL(value)}
          onChangeText={(text) => onChange(centsFromDigits(text))}
          keyboardType="number-pad"
          selectionColor={colors.primary}
          accessibilityLabel={label}
          className="font-display text-[22px] leading-[30px] text-ink"
          style={{ outlineStyle: 'none' } as object}
        />
      </Glass>
      {error ? (
        <AppText variant="caption" tone="expense">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
