import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Controller, useForm, useWatch, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ChevronLeft } from 'lucide-react-native';

import { TOP_GAP } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { PrimaryButton } from '@/components/ui/primary-button';
import { TextField } from '@/components/ui/text-field';
import { useSession } from '@/features/auth/session-provider';
import { friendlyError, useSaveProfile, useSettings } from '@/features/finance/api';
import { GoalOption } from '@/features/profile/goal-option';
import { GOALS, suggestedBudgetCents } from '@/features/profile/goals';
import type { GoalId, UserSettings } from '@/lib/database.types';
import { formatBRDate, maskBRDate, parseBRDate, todayISO } from '@/lib/dates';
import { centsFromDigits, formatBRL, formatPercent } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';

import { palette } from '@/theme/palette';
const schema = z
  .object({
    name: z.string().trim().min(1, 'Conta pra gente como quer ser chamado(a).').max(40, 'Use no máximo 40 caracteres.'),
    birth: z.string().refine((text) => {
      const iso = parseBRDate(text);
      return iso !== null && iso >= '1900-01-01' && iso <= todayISO();
    }, 'Use o formato dia/mês/ano, como 14/03/1995.'),
    incomeCents: z.number().int().min(1, 'Digite um valor maior que zero. Pode ser aproximado.'),
    goals: z.array(z.string()).min(1, 'Escolha pelo menos um objetivo.'),
    purchaseName: z.string().trim().max(60, 'Use no máximo 60 caracteres.'),
    purchaseCents: z.number().int().min(0),
    budgetCents: z.number().int().min(1, 'Digite um limite maior que zero.'),
  })
  .refine((values) => !values.goals.includes('buy_something') || values.purchaseName.length > 0, {
    path: ['purchaseName'],
    message: 'Conta pra gente o que você quer comprar.',
  });
type FormValues = z.infer<typeof schema>;

/** Campos validados em cada passo (o último passo valida tudo ao salvar). */
const STEPS: FieldPath<FormValues>[][] = [['name'], ['birth'], ['incomeCents'], ['goals', 'purchaseName'], ['budgetCents']];

function defaultsFrom(settings: UserSettings | null | undefined): FormValues {
  return {
    name: settings?.display_name ?? '',
    birth: settings?.birth_date ? formatBRDate(settings.birth_date) : '',
    incomeCents: settings?.monthly_income_cents ?? 0,
    goals: settings?.goals ?? [],
    purchaseName: settings?.purchase_goal_name ?? '',
    purchaseCents: settings?.purchase_goal_cents ?? 0,
    budgetCents: settings?.monthly_budget_cents ?? 0,
  };
}

/**
 * "Vamos nos conhecer": perfil em 5 passos curtos.
 * Aparece sozinho depois do primeiro login e pode ser reaberto em Ajustes (?editar=1).
 */
export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { session } = useSession();
  const { editar } = useLocalSearchParams<{ editar?: string }>();
  const isEditing = editar === '1';

  const settings = useSettings();
  const saveProfile = useSaveProfile();
  const [step, setStep] = useState(0);
  const isLastStep = step === STEPS.length - 1;

  const { control, trigger, getValues, setValue, clearErrors, handleSubmit, formState } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaultsFrom(settings.data),
  });
  const name = useWatch({ control, name: 'name' }).trim();
  const goals = useWatch({ control, name: 'goals' });
  const incomeCents = useWatch({ control, name: 'incomeCents' });
  const budgetCents = useWatch({ control, name: 'budgetCents' });

  /** Ao corrigir um campo, a mensagem de erro dele some na hora. */
  const change =
    <K extends keyof FormValues>(field: K, onChange: (value: FormValues[K]) => void) =>
    (value: FormValues[K]) => {
      onChange(value);
      if (formState.errors[field]) clearErrors(field);
    };

  const goNext = async () => {
    if (!(await trigger(STEPS[step]))) return;
    // Ao chegar no último passo, sugere um orçamento se ainda não houver um.
    if (step === STEPS.length - 2 && getValues('budgetCents') === 0) {
      setValue('budgetCents', suggestedBudgetCents(getValues('incomeCents')));
    }
    setStep((current) => current + 1);
  };

  const goBack = () => {
    if (step > 0) setStep((current) => current - 1);
    else if (isEditing) router.back();
  };

  const onSubmit = handleSubmit(async (values) => {
    if (!session) return;
    const wantsToBuy = values.goals.includes('buy_something');
    await saveProfile.mutateAsync({
      userId: session.user.id,
      profile: {
        display_name: values.name,
        birth_date: parseBRDate(values.birth),
        monthly_income_cents: values.incomeCents,
        goals: values.goals as GoalId[],
        purchase_goal_name: wantsToBuy ? values.purchaseName : null,
        purchase_goal_cents: wantsToBuy && values.purchaseCents > 0 ? values.purchaseCents : null,
        monthly_budget_cents: values.budgetCents,
      },
    });
    router.replace('/');
  });

  const toggleGoal = (id: GoalId) => {
    const current = getValues('goals');
    setValue('goals', current.includes(id) ? current.filter((goal) => goal !== id) : [...current, id]);
    if (formState.errors.goals) clearErrors('goals');
    if (id === 'buy_something' && formState.errors.purchaseName) clearErrors('purchaseName');
  };

  const savingsRatio = incomeCents > 0 ? Math.max(incomeCents - budgetCents, 0) / incomeCents : 0;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + TOP_GAP, paddingBottom: insets.bottom + 24 }}>
        <View className="w-full max-w-[520px] flex-1 gap-7 self-center px-5">
          {/* Topo: voltar + progresso */}
          <View className="flex-row items-center gap-3">
            <Pressable
              onPress={goBack}
              disabled={step === 0 && !isEditing}
              accessibilityRole="button"
              accessibilityLabel="Voltar"
              className="h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5"
              style={{ opacity: step === 0 && !isEditing ? 0 : 1 }}>
              <ChevronLeft size={20} color={colors.ink} />
            </Pressable>
            <View
              className="flex-1 flex-row gap-1.5"
              accessibilityRole="progressbar"
              accessibilityLabel={`Passo ${step + 1} de ${STEPS.length}`}>
              {STEPS.map((_, index) => (
                <View
                  key={index}
                  className="h-1.5 flex-1 rounded-full"
                  style={{ backgroundColor: index <= step ? colors.primary : palette.surfaceMuted }}
                />
              ))}
            </View>
          </View>

          <View className="flex-1 gap-6">
            {step === 0 && (
              <>
                <Mascot celebrating={false} />
                <Question
                  title={isEditing ? 'Vamos revisar seu perfil' : 'Oi! Eu sou a Heidrun.'}
                  subtitle="São 4 perguntas rápidas para o app trabalhar em volta de você: seu orçamento, suas dicas e seus alertas."
                />
                <Controller
                  control={control}
                  name="name"
                  render={({ field }) => (
                    <TextField
                      label="Como podemos te chamar?"
                      value={field.value}
                      onChangeText={change('name', field.onChange)}
                      onBlur={field.onBlur}
                      placeholder="Seu nome ou apelido"
                      autoCapitalize="words"
                      autoComplete="given-name"
                      maxLength={40}
                      autoFocus={!isEditing}
                      returnKeyType="next"
                      onSubmitEditing={goNext}
                      error={formState.errors.name?.message}
                    />
                  )}
                />
              </>
            )}

            {step === 1 && (
              <>
                <Question title={`Prazer, ${name}! Quando é seu aniversário?`} subtitle="Prometo lembrar do seu dia." />
                <Controller
                  control={control}
                  name="birth"
                  render={({ field }) => (
                    <TextField
                      label="Data de nascimento"
                      value={field.value}
                      onChangeText={(text) => change('birth', field.onChange)(maskBRDate(text))}
                      onBlur={field.onBlur}
                      placeholder="dd/mm/aaaa"
                      keyboardType="number-pad"
                      autoComplete="birthdate-full"
                      maxLength={10}
                      autoFocus
                      error={formState.errors.birth?.message}
                    />
                  )}
                />
              </>
            )}

            {step === 2 && (
              <>
                <Question
                  title="Quanto você recebe por mês?"
                  subtitle="Some o que cai na conta todo mês: salário, pensão, renda fixa. Pode ser aproximado. É a base do seu orçamento e das dicas."
                />
                <Controller
                  control={control}
                  name="incomeCents"
                  render={({ field }) => (
                    <MoneyField
                      label="Renda mensal"
                      cents={field.value}
                      onChange={change('incomeCents', field.onChange)}
                      error={formState.errors.incomeCents?.message}
                    />
                  )}
                />
              </>
            )}

            {step === 3 && (
              <>
                <Question
                  title="O que você quer conquistar?"
                  subtitle="Escolha quantos quiser. As dicas do app vão girar em torno disso."
                />
                <View className="gap-2.5">
                  {GOALS.map((goal) => (
                    <GoalOption
                      key={goal.id}
                      id={goal.id}
                      label={goal.label}
                      selected={goals.includes(goal.id)}
                      onToggle={() => toggleGoal(goal.id)}
                    />
                  ))}
                </View>
                {formState.errors.goals && (
                  <AppText tone="expense" accessibilityLiveRegion="polite">
                    {formState.errors.goals.message}
                  </AppText>
                )}
                {goals.includes('buy_something') && (
                  <Glass className="gap-4 p-4">
                    <Controller
                      control={control}
                      name="purchaseName"
                      render={({ field }) => (
                        <TextField
                          label="O que você quer comprar?"
                          value={field.value}
                          onChangeText={change('purchaseName', field.onChange)}
                          onBlur={field.onBlur}
                          placeholder="Ex.: notebook novo, viagem, carro"
                          maxLength={60}
                          error={formState.errors.purchaseName?.message}
                        />
                      )}
                    />
                    <Controller
                      control={control}
                      name="purchaseCents"
                      render={({ field }) => (
                        <MoneyField label="Quanto custa, mais ou menos? (opcional)" cents={field.value} onChange={field.onChange} compact />
                      )}
                    />
                  </Glass>
                )}
              </>
            )}

            {step === 4 && (
              <>
                <Mascot celebrating />
                <Question
                  title={`Tudo pronto, ${name}!`}
                  subtitle={`Com a sua renda de ${formatBRL(incomeCents)}, sugerimos este limite de gastos por mês. Assim sobram ${formatPercent(savingsRatio)} para os seus objetivos.`}
                />
                <Controller
                  control={control}
                  name="budgetCents"
                  render={({ field }) => (
                    <MoneyField
                      label="Limite de gastos por mês"
                      cents={field.value}
                      onChange={change('budgetCents', field.onChange)}
                      error={formState.errors.budgetCents?.message}
                    />
                  )}
                />
                <AppText variant="caption" tone="muted">
                  É ele que enche o reservatório da tela inicial. Dá para mudar quando quiser em Ajustes.
                </AppText>
              </>
            )}
          </View>

          {saveProfile.error && (
            <AppText tone="expense" accessibilityLiveRegion="polite">
              {friendlyError(saveProfile.error)}
            </AppText>
          )}
          <PrimaryButton
            label={isLastStep ? (isEditing ? 'Salvar perfil' : 'Começar a usar') : 'Continuar'}
            onPress={isLastStep ? () => onSubmit() : goNext}
            loading={saveProfile.isPending}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Question({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View className="gap-2">
      <AppText variant="title" accessibilityRole="header">
        {title}
      </AppText>
      <AppText tone="muted">{subtitle}</AppText>
    </View>
  );
}

function Mascot({ celebrating }: { celebrating: boolean }) {
  return (
    <Image
      source={
        celebrating
          ? require('@/assets/brand/heidrun-comemorando-360.png')
          : require('@/assets/brand/heidrun-mascote-360.png')
      }
      accessible={false}
      style={{ width: 88, height: 88, borderRadius: 24, boxShadow: '0 12px 32px rgba(245, 166, 35, 0.25)' }}
    />
  );
}

type MoneyFieldProps = { label: string; cents: number; onChange: (cents: number) => void; error?: string; compact?: boolean };

/** Valor em reais no estilo caixa eletrônico (só números, entram pela direita). */
function MoneyField({ label, cents, onChange, error, compact }: MoneyFieldProps) {
  const { colors } = useTheme();
  return (
    <View className="gap-1.5">
      <Glass tint="amber" radius={compact ? 16 : 24} className={compact ? 'gap-0.5 px-4 py-2' : 'gap-1 px-5 py-4'}>
        <AppText variant="label" style={{ color: palette.onAmberMuted }}>
          {label}
        </AppText>
        <TextInput
          value={formatBRL(cents)}
          onChangeText={(text) => onChange(centsFromDigits(text))}
          keyboardType="number-pad"
          selectionColor={colors.primary}
          accessibilityLabel={label}
          className={compact ? 'font-display text-[22px] leading-[30px] text-ink' : 'font-display-bold text-[36px] leading-[44px] text-ink'}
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
