import { useEffect } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X } from 'lucide-react-native';

import { TOP_GAP } from '@/components/screen';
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
  useCreateInstallments,
  useCreateRecurringRule,
  useCreditCards,
  useDeleteInstallmentGroup,
  useDeleteTransaction,
  useSaveTransaction,
  useTransaction,
  useTransactionsBetween,
  undoCreatedTransaction,
} from '@/features/finance/api';
import { showToast } from '@/features/feedback/toast';
import { previewWithExpense } from '@/features/budget/category-limits';
import { StatusTag } from '@/features/budget/limit-bar';
import { cardChargeDate } from '@/features/finance/cards';
import { MAX_INSTALLMENTS, MIN_INSTALLMENTS, splitInstallments } from '@/features/finance/installments';
import { addDays, dayOf, formatBRDate, formatMonthName, formatShortDate, monthEnd, monthStart, parseBRDate, todayISO } from '@/lib/dates';
import { uuidV4 } from '@/lib/uuid';
import { centsFromDigits, formatBRL } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';

import { palette } from '@/theme/palette';
const schema = z
  .object({
    type: z.enum(['expense', 'income']),
    amountCents: z.number().int().min(1, 'Digite um valor maior que zero.'),
    description: z.string().trim().max(80, 'Use no máximo 80 caracteres.'),
    categoryId: z.string({ message: 'Escolha uma categoria.' }).min(1, 'Escolha uma categoria.'),
    // "Pagar com": o id de uma conta, ou "card:<id>" para um cartão de crédito.
    accountId: z.string({ message: 'Escolha como pagou.' }).min(1, 'Escolha como pagou.'),
    dateChoice: z.enum(['today', 'yesterday', 'other']),
    customDate: z.string(),
    // Só uma vez | todo mês (conta fixa) | parcelado
    repeat: z.enum(['once', 'monthly', 'installments']),
    installmentCount: z.string(),
  })
  .refine((values) => values.dateChoice !== 'other' || parseBRDate(values.customDate) !== null, {
    path: ['customDate'],
    message: 'Use o formato dia/mês/ano, como 18/11/2026.',
  })
  .refine(
    (values) => {
      if (values.repeat !== 'installments') return true;
      const count = Number(values.installmentCount);
      return Number.isInteger(count) && count >= MIN_INSTALLMENTS && count <= MAX_INSTALLMENTS;
    },
    { path: ['installmentCount'], message: `Escolha de ${MIN_INSTALLMENTS} a ${MAX_INSTALLMENTS} parcelas.` },
  );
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
function confirmDelete(onConfirm: () => void, message = 'Este lançamento será apagado de vez.') {
  if (Platform.OS === 'web') {
    if (window.confirm(message)) onConfirm();
    return;
  }
  Alert.alert('Apagar?', message, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Apagar', style: 'destructive', onPress: onConfirm },
  ]);
}

/**
 * Criar ou editar um lançamento.
 * - /novo-lancamento            -> novo gasto
 * - /novo-lancamento?tipo=entrada -> nova entrada
 * - /novo-lancamento?repetir=mensal -> nova conta fixa
 * - /novo-lancamento?id=...     -> editar (e apagar)
 */
export default function TransactionFormScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id?: string; tipo?: string; repetir?: string; valor?: string; categoria?: string }>();
  const editingId = params.id;

  const accounts = useAccounts();
  const cards = useCreditCards();
  const categories = useCategories();
  const existing = useTransaction(editingId);
  const save = useSaveTransaction();
  const remove = useDeleteTransaction();
  const createRule = useCreateRecurringRule();
  const createInstallments = useCreateInstallments();
  const removeGroup = useDeleteInstallmentGroup();

  const { control, handleSubmit, setValue, reset, formState } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: params.tipo === 'entrada' ? 'income' : 'expense',
      // Vindo do "Gastei" (mais detalhes): já chega com o valor e a categoria escolhidos.
      amountCents: Number(params.valor) || 0,
      description: '',
      categoryId: params.categoria ?? '',
      accountId: '',
      dateChoice: 'today',
      customDate: '',
      repeat: params.repetir === 'mensal' ? 'monthly' : 'once',
      installmentCount: '',
    },
  });
  const type = useWatch({ control, name: 'type' });
  const accountId = useWatch({ control, name: 'accountId' });
  const dateChoice = useWatch({ control, name: 'dateChoice' });
  const repeat = useWatch({ control, name: 'repeat' });
  const amountCents = useWatch({ control, name: 'amountCents' });
  const installmentCount = Number(useWatch({ control, name: 'installmentCount' })) || 0;
  const categoryId = useWatch({ control, name: 'categoryId' });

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
      accountId: loaded.credit_card_id ? `card:${loaded.credit_card_id}` : loaded.account_id,
      ...dateToChoice(loaded.occurred_on),
      repeat: 'once', // ao editar, mexemos só neste lançamento
      installmentCount: '',
    });
  }, [loaded, reset]);

  const categoryOptions = (categories.data ?? [])
    .filter((category) => category.type === type)
    .map((category) => ({ value: category.id, label: category.name }));
  // Contas sempre; cartões só para gastos.
  const accountOptions = [
    ...(accounts.data ?? []).map((account) => ({ value: account.id, label: account.name })),
    ...(type === 'expense' ? (cards.data ?? []).map((card) => ({ value: `card:${card.id}`, label: `${card.name} (cartão)` })) : []),
  ];
  const selectedCard = accountId.startsWith('card:') ? cards.data?.find((card) => `card:${card.id}` === accountId) : undefined;

  /** Traduz o "Pagar com" para o banco: conta que paga + cartão (se houver). */
  const paymentFor = (choice: string) => {
    const card = choice.startsWith('card:') ? cards.data?.find((c) => `card:${c.id}` === choice) : undefined;
    return card ? { account_id: card.payment_account_id, credit_card_id: card.id } : { account_id: choice, credit_card_id: null };
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const categoryName = (id: string) => categories.data?.find((category) => category.id === id)?.name ?? 'Lançamento';

  const onSubmit = handleSubmit(async (values) => {
    const date = resolveDate(values);
    const description = values.description || null;

    if (!editingId && values.repeat === 'monthly') {
      // Conta fixa: o app lança sozinho todo mês, no mesmo dia.
      await createRule.mutateAsync({
        type: values.type,
        amount_cents: values.amountCents,
        description: description ?? categoryName(values.categoryId),
        category_id: values.categoryId,
        ...paymentFor(values.accountId),
        day_of_month: dayOf(date),
        starts_on: date,
      });
      showToast({ message: `Conta fixa criada: ${formatBRL(values.amountCents)} todo dia ${dayOf(date)}.` });
    } else if (!editingId && values.repeat === 'installments') {
      // Parcelado: cria todas as parcelas de uma vez, uma por mês.
      const groupId = uuidV4();
      const count = Number(values.installmentCount);
      const label = description ?? categoryName(values.categoryId);
      await createInstallments.mutateAsync(
        splitInstallments(values.amountCents, count, date).map((part) => ({
          type: 'expense' as const,
          amount_cents: part.amountCents,
          occurred_on: part.date,
          description: `${label} (${part.number}/${count})`,
          category_id: values.categoryId,
          ...paymentFor(values.accountId),
          installment_group_id: groupId,
          installment_number: part.number,
          installment_count: count,
        })),
      );
      showToast({ message: `Parcelado em ${count}x registrado (${formatBRL(values.amountCents)} no total).` });
    } else {
      const saved = await save.mutateAsync({
        id: editingId,
        type: values.type,
        amount_cents: values.amountCents,
        description,
        category_id: values.categoryId,
        ...paymentFor(values.accountId),
        occurred_on: date,
      });
      const isExpense = values.type === 'expense';
      showToast(
        editingId
          ? { message: 'Lançamento atualizado.' }
          : {
              message: `${isExpense ? 'Gasto' : 'Entrada'} de ${formatBRL(values.amountCents)} ${isExpense ? 'registrado' : 'registrada'}.`,
              action: {
                label: 'Desfazer',
                onPress: async () => {
                  try {
                    await undoCreatedTransaction(saved.id);
                    showToast({ message: 'Pronto, desfeito.' });
                  } catch {
                    showToast({ message: 'Não deu para desfazer. Apague pelo Extrato.' });
                  }
                },
              },
            },
      );
    }
    close();
  });

  const isLoading = accounts.isPending || categories.isPending || (Boolean(editingId) && existing.isPending);
  const loadError = accounts.error ?? categories.error ?? existing.error;
  const actionError = save.error ?? remove.error ?? createRule.error ?? createInstallments.error ?? removeGroup.error;
  const customDate = useWatch({ control, name: 'customDate' });
  const chosenDate =
    dateChoice === 'today' ? todayISO() : dateChoice === 'yesterday' ? addDays(todayISO(), -1) : parseBRDate(customDate);
  const billPreview = selectedCard && chosenDate ? cardChargeDate(chosenDate, selectedCard) : null;
  const isSaving = save.isPending || createRule.isPending || createInstallments.isPending;

  // Limite da categoria: como fica o mês em que este gasto será cobrado (no cartão, o da fatura).
  const chargeMonth = monthStart(billPreview ?? chosenDate ?? todayISO());
  const chargeMonthItems = useTransactionsBetween(chargeMonth, monthEnd(chargeMonth));
  const limitCategory =
    type === 'expense' ? categories.data?.find((category) => category.id === categoryId && category.monthly_limit_cents) : undefined;
  const installmentPreview =
    repeat === 'installments' && installmentCount >= MIN_INSTALLMENTS && amountCents > 0
      ? splitInstallments(amountCents, Math.min(installmentCount, MAX_INSTALLMENTS), todayISO())
      : null;
  const limitPreview =
    limitCategory?.monthly_limit_cents && chargeMonthItems.data
      ? previewWithExpense(
          limitCategory.monthly_limit_cents,
          chargeMonthItems.data
            .filter((t) => t.type === 'expense' && t.category_id === limitCategory.id && t.id !== editingId)
            .reduce((sum, t) => sum + t.amount_cents, 0),
          installmentPreview?.[0]?.amountCents ?? amountCents,
        )
      : null;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + TOP_GAP, paddingBottom: insets.bottom + 32 }}>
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
            <ActivityIndicator color={colors.primaryStrong} className="py-16" />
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
                        if (value === 'income' && accountId.startsWith('card:') && firstAccountId) setValue('accountId', firstAccountId);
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
                    <AppText variant="label" style={{ color: palette.onAmberMuted }}>
                      {repeat === 'installments' ? 'Valor total da compra' : 'Valor'}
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

              {!editingId && (
                <Controller
                  control={control}
                  name="repeat"
                  render={({ field }) => (
                    <ChipSelect
                      label="Repetir"
                      options={[
                        { value: 'once', label: 'Só uma vez' },
                        { value: 'monthly', label: 'Todo mês' },
                        ...(type === 'expense' ? [{ value: 'installments', label: 'Parcelado' }] : []),
                      ]}
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              )}
              {!editingId && repeat === 'installments' && type === 'expense' && (
                <Controller
                  control={control}
                  name="installmentCount"
                  render={({ field }) => (
                    <View className="gap-1.5">
                      <TextField
                        label="Em quantas parcelas?"
                        value={field.value}
                        onChangeText={(text) => field.onChange(text.replace(/\D/g, '').slice(0, 2))}
                        onBlur={field.onBlur}
                        placeholder="Ex.: 10"
                        keyboardType="number-pad"
                        maxLength={2}
                        error={formState.errors.installmentCount?.message}
                      />
                      {installmentPreview && (
                        <AppText tone="primary" className="font-sans-semibold">
                          {installmentPreview.length}x de {formatBRL(installmentPreview[installmentPreview.length - 1].amountCents)}
                          {installmentPreview[0].amountCents !== installmentPreview[1].amountCents
                            ? ` (a 1ª de ${formatBRL(installmentPreview[0].amountCents)})`
                            : ''}
                        </AppText>
                      )}
                    </View>
                  )}
                />
              )}
              {!editingId && repeat === 'monthly' && (
                <AppText variant="caption" tone="muted">
                  Vira uma conta fixa: o app lança sozinho todo mês, no mesmo dia da data escolhida abaixo. Para parar, vá em Ajustes {'>'} Contas fixas.
                </AppText>
              )}
              {loaded?.recurring_rule_id && (
                <AppText variant="caption" tone="muted">
                  Este lançamento veio de uma conta fixa. Mudar aqui altera só este mês. Para parar de repetir, vá em Ajustes {'>'} Contas fixas.
                </AppText>
              )}
              {loaded?.installment_group_id && (
                <AppText variant="caption" tone="muted">
                  Parcela {loaded.installment_number} de {loaded.installment_count}. Mudar aqui altera só esta parcela.
                </AppText>
              )}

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
              {limitCategory?.monthly_limit_cents && limitPreview && (
                <View className="gap-1" accessibilityLiveRegion="polite">
                  <StatusTag
                    status={limitPreview.status}
                    label={{ ok: 'Dentro do limite', atencao: 'Perto do limite', estourou: 'Vai estourar o limite' }[limitPreview.status]}
                  />
                  <AppText variant="caption" tone="muted">
                    {limitCategory.name} em {formatMonthName(chargeMonth).toLowerCase()}:{' '}
                    {amountCents > 0 ? 'com este gasto, ' : ''}
                    {formatBRL(limitPreview.afterCents)} de {formatBRL(limitCategory.monthly_limit_cents)}
                    {limitPreview.overCents > 0 ? ` (${formatBRL(limitPreview.overCents)} acima do limite).` : '.'}
                  </AppText>
                </View>
              )}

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
                    label={type === 'expense' ? 'Pagar com' : 'Cai na conta'}
                    options={accountOptions}
                    value={field.value}
                    onChange={field.onChange}
                    error={formState.errors.accountId?.message}
                  />
                )}
              />
              {selectedCard && billPreview && (
                <AppText tone="primary" className="font-sans-semibold">
                  {repeat === 'installments' ? '1ª parcela na fatura' : 'Entra na fatura'} do {selectedCard.name} que vence em{' '}
                  {formatShortDate(billPreview)}.
                </AppText>
              )}

              <Controller
                control={control}
                name="dateChoice"
                render={({ field }) => (
                  <ChipSelect
                    label={repeat === 'installments' ? 'Data da 1ª parcela' : repeat === 'monthly' ? 'Data do 1º lançamento' : 'Data'}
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
                  label={
                    editingId
                      ? 'Salvar alterações'
                      : repeat === 'monthly'
                        ? 'Criar conta fixa'
                        : repeat === 'installments'
                          ? 'Registrar parcelas'
                          : type === 'expense'
                            ? 'Registrar gasto'
                            : 'Registrar entrada'
                  }
                  onPress={() => onSubmit()}
                  loading={isSaving}
                />
                {editingId && (
                  <PrimaryButton
                    label="Apagar lançamento"
                    variant="danger"
                    loading={remove.isPending}
                    onPress={() => confirmDelete(() =>
                        remove.mutate(editingId, {
                          onSuccess: () => {
                            showToast({ message: 'Lançamento apagado.' });
                            close();
                          },
                        }),
                      )}
                  />
                )}
                {loaded?.installment_group_id && (
                  <PrimaryButton
                    label={`Apagar todas as ${loaded.installment_count} parcelas`}
                    variant="danger"
                    loading={removeGroup.isPending}
                    onPress={() =>
                      confirmDelete(
                        () =>
                          removeGroup.mutate(loaded.installment_group_id!, {
                            onSuccess: () => {
                              showToast({ message: 'Parcelas apagadas.' });
                              close();
                            },
                          }),
                        `Todas as ${loaded.installment_count} parcelas desta compra serão apagadas de vez.`,
                      )
                    }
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
