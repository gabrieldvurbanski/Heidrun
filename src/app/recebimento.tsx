import { useEffect } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { router } from 'expo-router';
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
import { friendlyError, useAccounts, useCategories, useCreateRecurringRule } from '@/features/finance/api';
import { occurrenceIn } from '@/features/finance/cards';
import { formatShortDate, monthStart, todayISO } from '@/lib/dates';
import { centsFromDigits, formatBRL } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';

import { palette } from '@/theme/palette';
const schema = z
  .object({
    description: z.string().trim().min(1, 'Dê um nome, como "Salário" ou "Adiantamento".').max(80),
    amountCents: z.number().int().min(1, 'Digite um valor maior que zero. Pode ser aproximado.'),
    mode: z.enum(['fixed', 'business']),
    day: z.string(),
    accountId: z.string().min(1, 'Escolha em qual conta cai.'),
    categoryId: z.string(),
  })
  .refine((v) => {
    const n = Number(v.day);
    return v.mode === 'fixed' ? n >= 1 && n <= 31 : n >= 1 && n <= 23;
  }, { path: ['day'], message: 'Dia fixo: de 1 a 31. Dia útil: de 1 a 23.' });
type FormValues = z.infer<typeof schema>;

/** Adicionar um recebimento: descrição, valor e quando cai (dia fixo ou N-ésimo dia útil). */
export default function IncomeFormScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const accounts = useAccounts();
  const categories = useCategories();
  const create = useCreateRecurringRule();

  const { control, handleSubmit, setValue, formState } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { description: '', amountCents: 0, mode: 'fixed', day: '', accountId: '', categoryId: '' },
  });
  const mode = useWatch({ control, name: 'mode' });
  const day = Number(useWatch({ control, name: 'day' }));
  const accountId = useWatch({ control, name: 'accountId' });
  const categoryId = useWatch({ control, name: 'categoryId' });

  const incomeCategories = (categories.data ?? []).filter((category) => category.type === 'income');
  const firstAccountId = accounts.data?.[0]?.id;
  const salaryCategoryId = incomeCategories.find((category) => category.name === 'Salário')?.id ?? incomeCategories[0]?.id;
  useEffect(() => {
    if (!accountId && firstAccountId) setValue('accountId', firstAccountId);
    if (!categoryId && salaryCategoryId) setValue('categoryId', salaryCategoryId);
  }, [accountId, firstAccountId, categoryId, salaryCategoryId, setValue]);

  // Próxima vez que cai, para a pessoa conferir a regra.
  const today = todayISO();
  const rule = mode === 'business' ? { day_of_month: null, business_day: day } : { day_of_month: day, business_day: null };
  const validDay = mode === 'fixed' ? day >= 1 && day <= 31 : day >= 1 && day <= 23;
  const next = validDay
    ? [monthStart(today), monthStart(today, 1)].map((month) => occurrenceIn(rule, month)).find((date) => date > today)
    : null;

  const onSubmit = handleSubmit(async (values) => {
    const n = Number(values.day);
    await create.mutateAsync({
      type: 'income',
      description: values.description,
      amount_cents: values.amountCents,
      account_id: values.accountId,
      category_id: values.categoryId || null,
      day_of_month: values.mode === 'fixed' ? n : null,
      business_day: values.mode === 'business' ? n : null,
      // A partir de amanhã: não duplica o que você já registrou à mão neste mês.
      starts_on: today,
    });
    router.back();
  });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + TOP_GAP, paddingBottom: insets.bottom + 32 }}>
        <View className="w-full max-w-[520px] gap-6 self-center px-5">
          <View className="flex-row items-center gap-3">
            <IconButton icon={ChevronLeft} label="Voltar" size="sm" onPress={() => router.back()} />
            <AppText variant="title">Novo recebimento</AppText>
          </View>

          <Controller
            control={control}
            name="description"
            render={({ field }) => (
              <TextField label="Descrição" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur}
                placeholder="Ex.: Salário, Adiantamento" maxLength={80} error={formState.errors.description?.message} />
            )}
          />

          <Controller
            control={control}
            name="amountCents"
            render={({ field }) => (
              <View className="gap-1.5">
                <Glass tint="amber" radius={24} className="gap-1 px-5 py-4">
                  <AppText variant="label" style={{ color: palette.onAmberMuted }}>
                    Valor
                  </AppText>
                  <TextInput
                    value={formatBRL(field.value)}
                    onChangeText={(text) => field.onChange(centsFromDigits(text))}
                    keyboardType="number-pad"
                    selectionColor={colors.primary}
                    accessibilityLabel="Valor"
                    className="font-display-bold text-[34px] leading-[42px] text-ink"
                    style={{ outlineStyle: 'none' } as object}
                  />
                </Glass>
                {formState.errors.amountCents && (
                  <AppText variant="caption" tone="expense">
                    {formState.errors.amountCents.message}
                  </AppText>
                )}
              </View>
            )}
          />

          <Controller
            control={control}
            name="mode"
            render={({ field }) => (
              <ChipSelect
                label="Quando cai?"
                options={[
                  { value: 'fixed', label: 'Dia fixo do mês' },
                  { value: 'business', label: 'Dia útil' },
                ]}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
          <Controller
            control={control}
            name="day"
            render={({ field }) => (
              <TextField
                label={mode === 'fixed' ? 'Todo dia' : 'Qual dia útil? (ex.: 5 = 5º dia útil)'}
                value={field.value}
                onChangeText={(text) => field.onChange(text.replace(/\D/g, '').slice(0, 2))}
                onBlur={field.onBlur}
                placeholder={mode === 'fixed' ? 'Ex.: 20' : 'Ex.: 5'}
                keyboardType="number-pad"
                maxLength={2}
                error={formState.errors.day?.message}
              />
            )}
          />
          {next && (
            <AppText tone="primary" className="font-sans-semibold">
              Próximo: {formatShortDate(next)}
            </AppText>
          )}

          <Controller
            control={control}
            name="accountId"
            render={({ field }) => (
              <ChipSelect
                label="Cai na conta"
                options={(accounts.data ?? []).map((account) => ({ value: account.id, label: account.name }))}
                value={field.value}
                onChange={field.onChange}
                error={formState.errors.accountId?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="categoryId"
            render={({ field }) => (
              <ChipSelect
                label="Categoria"
                options={incomeCategories.map((category) => ({ value: category.id, label: category.name }))}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />

          {create.error && <AppText tone="expense">{friendlyError(create.error)}</AppText>}
          <PrimaryButton label="Salvar recebimento" onPress={() => onSubmit()} loading={create.isPending} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
