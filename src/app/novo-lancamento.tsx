import { useEffect } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X } from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import { ChipSelect } from '@/components/ui/chip-select';
import { Glass } from '@/components/ui/glass';
import { PrimaryButton } from '@/components/ui/primary-button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { TextField } from '@/components/ui/text-field';
import {
  friendlyError,
  useAccounts,
  useCategories,
  useDeleteTransaction,
  useSaveTransaction,
  useTransaction,
} from '@/features/finance/api';
import { addDays, formatBRDate, parseBRDate, todayISO } from '@/lib/dates';
import { centsFromDigits, formatBRL } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';

const schema = z
  .object({
    type: z.enum(['expense', 'income']),
    amountCents: z.number().int().min(1, 'Digite um valor maior que zero.'),
    description: z.string().trim().max(80, 'Use no máximo 80 caracteres.'),
    categoryId: z.string({ message: 'Escolha uma categoria.' }).min(1, 'Escolha uma categoria.'),
    accountId: z.string({ message: 'Escolha uma conta.' }).min(1, 'Escolha uma conta.'),
    dateChoice: z.enum(['today', 'yesterday', 'other']),
    customDate: z.string(),
  })
  .refine((values) => values.dateChoice !== 'other' || parseBRDate(values.customDate) !== null, {
    path: ['customDate'],
    message: 'Use o formato dia/mês/ano, como 18/11/2026.',
  });
type FormValues = z.infer<typeof schema>;

/** Converte a escolha de data do formulário em 'AAAA-MM-DD'. */
function resolveDate(values: FormValues): string {
  if (values.dateChoice === 'today') return todayISO();
  if (values.dateChoice === 'yesterday') return addDays(todayISO(), -1);
  return parseBRDate(values.customDate) ?? todayISO();
}

/** E o caminho inverso, ao abrir um lançamento para editar. */
function dateToChoice(iso: string): Pick<FormValues, 'dateChoice' | 'customDate'> {
  if (iso === todayISO()) return { dateChoice: 'today', customDate: '' };
  if (iso === addDays(todayISO(), -1)) return { dateChoice: 'yesterday', customDate: '' };
  return { dateChoice: 'other', customDate: formatBRDate(iso) };
}

/** Pergunta antes de apagar (no navegador, o Alert nativo não existe). */
function confirmDelete(onConfirm: () => void) {
  const message = 'Este lançamento será apagado de vez.';
  if (Platform.OS === 'web') {
    if (window.confirm(message)) onConfirm();
    return;
  }
  Alert.alert('Apagar lançamento?', message, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Apagar', style: 'destructive', onPress: onConfirm },
  ]);
}

/**
 * Criar ou editar um lançamento.
 * - /novo-lancamento            -> novo gasto
 * - /novo-lancamento?tipo=entrada -> nova entrada
 * - /novo-lancamento?id=...     -> editar (e apagar)
 */
export default function TransactionFormScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id?: string; tipo?: string }>();
  const editingId = params.id;

  const accounts = useAccounts();
  const categories = useCategories();
  const existing = useTransaction(editingId);
  const save = useSaveTransaction();
  const remove = useDeleteTransaction();

  const { control, handleSubmit, setValue, reset, formState } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: params.tipo === 'entrada' ? 'income' : 'expense',
      amountCents: 0,
      description: '',
      categoryId: '',
      accountId: '',
      dateChoice: 'today',
      customDate: '',
    },
  });
  const type = useWatch({ control, name: 'type' });
  const accountId = useWatch({ control, name: 'accountId' });
  const dateChoice = useWatch({ control, name: 'dateChoice' });

  // Conta padrão: a primeira da lista (só para lançamentos novos).
  const firstAccountId = accounts.data?.[0]?.id;
  useEffect(() => {
    if (!editingId && !accountId && firstAccountId) setValue('accountId', firstAccountId);
  }, [editingId, accountId, firstAccountId, setValue]);

  // Ao editar, preenche o formulário com o lançamento salvo.
  const loaded = existing.data;
  useEffect(() => {
    if (!loaded) return;
    reset({
      type: loaded.type,
      amountCents: loaded.amount_cents,
      description: loaded.description ?? '',
      categoryId: loaded.category_id ?? '',
      accountId: loaded.account_id,
      ...dateToChoice(loaded.occurred_on),
    });
  }, [loaded, reset]);

  const categoryOptions = (categories.data ?? [])
    .filter((category) => category.type === type)
    .map((category) => ({ value: category.id, label: category.name }));
  const accountOptions = (accounts.data ?? []).map((account) => ({ value: account.id, label: account.name }));

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const onSubmit = handleSubmit(async (values) => {
    await save.mutateAsync({
      id: editingId,
      type: values.type,
      amount_cents: values.amountCents,
      description: values.description || null,
      category_id: values.categoryId,
      account_id: values.accountId,
      occurred_on: resolveDate(values),
    });
    close();
  });

  const isLoading = accounts.isPending || categories.isPending || (Boolean(editingId) && existing.isPending);
  const loadError = accounts.error ?? categories.error ?? existing.error;
  const actionError = save.error ?? remove.error;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 32 }}>
        <View className="w-full max-w-[520px] gap-6 self-center px-5">
          <View className="flex-row items-center justify-between">
            <AppText variant="title">{editingId ? 'Editar lançamento' : 'Novo lançamento'}</AppText>
            <Pressable
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel="Fechar"
              className="h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5">
              <X size={20} color={colors.ink} />
            </Pressable>
          </View>

          {isLoading ? (
            <ActivityIndicator color={colors.primary} className="py-16" />
          ) : loadError ? (
            <AppText tone="expense">{friendlyError(loadError)}</AppText>
          ) : (
            <>
              <Controller
                control={control}
                name="type"
                render={({ field }) => (
                  <View className="items-start">
                    <SegmentedControl
                      options={[
                        { value: 'expense', label: 'Gasto' },
                        { value: 'income', label: 'Entrada' },
                      ]}
                      value={field.value}
                      onChange={(value) => {
                        field.onChange(value);
                        setValue('categoryId', ''); // categorias de gasto e de entrada são diferentes
                      }}
                    />
                  </View>
                )}
              />

              <Controller
                control={control}
                name="amountCents"
                render={({ field }) => (
                  <Glass tint="amber" radius={24} className="gap-1 px-5 py-4">
                    <AppText variant="label" style={{ color: '#E6DABD' }}>
                      Valor
                    </AppText>
                    <TextInput
                      value={formatBRL(field.value)}
                      onChangeText={(text) => field.onChange(centsFromDigits(text))}
                      keyboardType="number-pad"
                      selectionColor={colors.primary}
                      accessibilityLabel="Valor"
                      autoFocus={!editingId}
                      className="font-display-bold text-[40px] leading-[48px] text-ink"
                      style={{ outlineStyle: 'none' } as object}
                    />
                    {formState.errors.amountCents && (
                      <AppText variant="caption" tone="expense">
                        {formState.errors.amountCents.message}
                      </AppText>
                    )}
                  </Glass>
                )}
              />

              <Controller
                control={control}
                name="categoryId"
                render={({ field }) => (
                  <ChipSelect
                    label="Categoria"
                    options={categoryOptions}
                    value={field.value}
                    onChange={field.onChange}
                    error={formState.errors.categoryId?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="description"
                render={({ field }) => (
                  <TextField
                    label="Descrição (opcional)"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    placeholder={type === 'expense' ? 'Ex.: mercado do bairro' : 'Ex.: salário de novembro'}
                    maxLength={80}
                    error={formState.errors.description?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="accountId"
                render={({ field }) => (
                  <ChipSelect
                    label="Conta"
                    options={accountOptions}
                    value={field.value}
                    onChange={field.onChange}
                    error={formState.errors.accountId?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="dateChoice"
                render={({ field }) => (
                  <ChipSelect
                    label="Data"
                    options={[
                      { value: 'today', label: 'Hoje' },
                      { value: 'yesterday', label: 'Ontem' },
                      { value: 'other', label: 'Outra data' },
                    ]}
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
              {dateChoice === 'other' && (
                <Controller
                  control={control}
                  name="customDate"
                  render={({ field }) => (
                    <TextField
                      label="Qual data?"
                      value={field.value}
                      onChangeText={field.onChange}
                      onBlur={field.onBlur}
                      placeholder="dd/mm/aaaa"
                      keyboardType="numbers-and-punctuation"
                      maxLength={10}
                      error={formState.errors.customDate?.message}
                    />
                  )}
                />
              )}

              {actionError && (
                <AppText tone="expense" accessibilityLiveRegion="polite">
                  {friendlyError(actionError)}
                </AppText>
              )}

              <View className="gap-2 pt-2">
                <PrimaryButton
                  label={editingId ? 'Salvar alterações' : type === 'expense' ? 'Registrar gasto' : 'Registrar entrada'}
                  onPress={() => onSubmit()}
                  loading={save.isPending}
                />
                {editingId && (
                  <PrimaryButton
                    label="Apagar lançamento"
                    variant="danger"
                    loading={remove.isPending}
                    onPress={() => confirmDelete(() => remove.mutate(editingId, { onSuccess: close }))}
                  />
                )}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
