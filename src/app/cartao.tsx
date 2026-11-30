import { useEffect } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ChevronLeft } from 'lucide-react-native';

import { TOP_GAP } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';
import { ChipSelect } from '@/components/ui/chip-select';
import { Glass } from '@/components/ui/glass';
import { IconButton } from '@/components/ui/icon-button';
import { PrimaryButton } from '@/components/ui/primary-button';
import { TextField } from '@/components/ui/text-field';
import { friendlyError, useAccounts, useCreditCards, useSaveCreditCard } from '@/features/finance/api';
import { cardChargeDate } from '@/features/finance/cards';
import { formatShortDate, todayISO } from '@/lib/dates';
import { centsFromDigits, formatBRL } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';

const day = (label: string) =>
  z.string().refine((text) => Number(text) >= 1 && Number(text) <= 31, `${label}: um dia de 1 a 31.`);

const schema = z.object({
  name: z.string().trim().min(1, 'Dê um nome ao cartão, como "Nubank".').max(30, 'Use no máximo 30 caracteres.'),
  closingDay: day('Fechamento'),
  dueDay: day('Vencimento'),
  limitCents: z.number().int().min(0),
  accountId: z.string().min(1, 'Escolha de qual conta sai o pagamento.'),
});
type FormValues = z.infer<typeof schema>;

/** Criar (/cartao) ou editar (/cartao?id=...) um cartão de crédito. */
export default function CardFormScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const accounts = useAccounts();
  const cards = useCreditCards();
  const save = useSaveCreditCard();
  const editing = cards.data?.find((card) => card.id === id);

  const { control, handleSubmit, setValue, reset, formState } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', closingDay: '', dueDay: '', limitCents: 0, accountId: '' },
  });
  const closingDay = Number(useWatch({ control, name: 'closingDay' }));
  const dueDay = Number(useWatch({ control, name: 'dueDay' }));
  const accountId = useWatch({ control, name: 'accountId' });

  // Ao editar, preenche com o cartão salvo; ao criar, sugere a primeira conta.
  useEffect(() => {
    if (editing) {
      reset({
        name: editing.name,
        closingDay: String(editing.closing_day),
        dueDay: String(editing.due_day),
        limitCents: editing.limit_cents ?? 0,
        accountId: editing.payment_account_id,
      });
    }
  }, [editing, reset]);
  const firstAccountId = accounts.data?.[0]?.id;
  useEffect(() => {
    if (!id && !accountId && firstAccountId) setValue('accountId', firstAccountId);
  }, [id, accountId, firstAccountId, setValue]);

  const validDays = closingDay >= 1 && closingDay <= 31 && dueDay >= 1 && dueDay <= 31;
  const example = validDays ? cardChargeDate(todayISO(), { closing_day: closingDay, due_day: dueDay }) : null;

  const onSubmit = handleSubmit(async (values) => {
    await save.mutateAsync({
      id,
      name: values.name,
      closing_day: Number(values.closingDay),
      due_day: Number(values.dueDay),
      limit_cents: values.limitCents > 0 ? values.limitCents : null,
      payment_account_id: values.accountId,
    });
    router.back();
  });

  const digits = (text: string) => text.replace(/\D/g, '').slice(0, 2);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + TOP_GAP, paddingBottom: insets.bottom + 32 }}>
        <View className="w-full max-w-[520px] gap-6 self-center px-5">
          <View className="flex-row items-center gap-3">
            <IconButton icon={ChevronLeft} label="Voltar" size="sm" onPress={() => router.back()} />
            <AppText variant="title">{id ? 'Editar cartão' : 'Novo cartão'}</AppText>
          </View>

          <Controller
            control={control}
            name="name"
            render={({ field }) => (
              <TextField label="Nome do cartão" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur}
                placeholder="Ex.: Nubank, Inter, Itaú" maxLength={30} error={formState.errors.name?.message} />
            )}
          />

          <View className="flex-row gap-3">
            <View className="flex-1">
              <Controller
                control={control}
                name="closingDay"
                render={({ field }) => (
                  <TextField label="Fecha no dia" value={field.value} onChangeText={(t) => field.onChange(digits(t))}
                    onBlur={field.onBlur} placeholder="Ex.: 25" keyboardType="number-pad" maxLength={2} error={formState.errors.closingDay?.message} />
                )}
              />
            </View>
            <View className="flex-1">
              <Controller
                control={control}
                name="dueDay"
                render={({ field }) => (
                  <TextField label="Vence no dia" value={field.value} onChangeText={(t) => field.onChange(digits(t))}
                    onBlur={field.onBlur} placeholder="Ex.: 5" keyboardType="number-pad" maxLength={2} error={formState.errors.dueDay?.message} />
                )}
              />
            </View>
          </View>
          {example && (
            <AppText tone="primary" className="font-sans-semibold">
              Uma compra feita hoje entra na fatura que vence em {formatShortDate(example)}.
            </AppText>
          )}
          <AppText variant="caption" tone="muted">
            Os dois dias aparecem no app do banco ou na fatura. Compras feitas no dia do fechamento já vão para a fatura seguinte.
          </AppText>

          <Controller
            control={control}
            name="limitCents"
            render={({ field }) => (
              <Glass radius={16} className="gap-0.5 px-4 py-2">
                <AppText variant="label" tone="muted">
                  Limite (opcional)
                </AppText>
                <TextInput
                  value={formatBRL(field.value)}
                  onChangeText={(text) => field.onChange(centsFromDigits(text))}
                  keyboardType="number-pad"
                  selectionColor={colors.primary}
                  accessibilityLabel="Limite (opcional)"
                  className="font-display text-[22px] leading-[30px] text-ink"
                  style={{ outlineStyle: 'none' } as object}
                />
              </Glass>
            )}
          />

          <Controller
            control={control}
            name="accountId"
            render={({ field }) => (
              <ChipSelect
                label="A fatura é paga pela conta"
                options={(accounts.data ?? []).map((account) => ({ value: account.id, label: account.name }))}
                value={field.value}
                onChange={field.onChange}
                error={formState.errors.accountId?.message}
              />
            )}
          />

          {save.error && <AppText tone="expense">{friendlyError(save.error)}</AppText>}
          <PrimaryButton label={id ? 'Salvar cartão' : 'Criar cartão'} onPress={() => onSubmit()} loading={save.isPending} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
