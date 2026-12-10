import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Delete, X } from 'lucide-react-native';

import { ErrorState, LoadingState } from '@/components/load-state';
import { AppText } from '@/components/ui/app-text';
import { ChipSelect } from '@/components/ui/chip-select';
import { IconButton } from '@/components/ui/icon-button';
import { useSession } from '@/features/auth/session-provider';
import { showToast } from '@/features/feedback/toast';
import {
  friendlyError,
  undoCreatedTransaction,
  useAccounts,
  useCategories,
  useCreditCards,
  useSaveTransaction,
  useTransactionsByPurchase,
} from '@/features/finance/api';
import { categoryIcon } from '@/features/simple/category-icon';
import { defaultPayment, paymentColumns, paymentOptions, pressKey, quickCategories } from '@/features/simple/quick-entry';
import { addDays, todayISO } from '@/lib/dates';
import { formatBRL } from '@/lib/money';
import { glass } from '@/theme/palette';
import { useTheme } from '@/theme/theme-provider';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'apagar'];

/** Vibração curtinha (só no celular; no navegador não faz nada). */
function buzz(kind: 'tap' | 'done') {
  if (Platform.OS === 'web') return;
  if (kind === 'done') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  else Haptics.selectionAsync().catch(() => {});
}

/**
 * "GASTEI" EM 2 TOQUES: digita o valor no teclado e toca na categoria. Pronto, está salvo.
 * Data = hoje; pagamento = o de sempre (a última escolha). O resto fica em "Mais detalhes".
 */
export default function QuickExpenseScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { session } = useSession();
  const userId = session?.user.id;
  const categories = useCategories();
  const cards = useCreditCards();
  const accounts = useAccounts();
  // Últimos 90 dias: para pôr primeiro as categorias que ela mais usa.
  const today = todayISO();
  const recent = useTransactionsByPurchase(addDays(today, -90), today);
  const save = useSaveTransaction();

  const [cents, setCents] = useState(0);
  const [payment, setPayment] = useState<string | null>(null);
  const [savedChoice, setSavedChoice] = useState<string | null | undefined>(undefined);

  const paymentKey = userId ? `heidrun:pagar-com:${userId}` : null;
  useEffect(() => {
    if (!paymentKey) return;
    AsyncStorage.getItem(paymentKey)
      .then((value) => setSavedChoice(value))
      .catch(() => setSavedChoice(null));
  }, [paymentKey]);

  const options = paymentOptions(cards.data ?? [], accounts.data ?? []);
  const chosen = payment ?? (savedChoice === undefined ? null : defaultPayment(savedChoice, options));
  const tiles = quickCategories(categories.data ?? [], recent.data ?? []);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const onCategory = async (categoryId: string, categoryName: string) => {
    const columns = chosen ? paymentColumns(chosen, cards.data ?? []) : null;
    if (!cents || !columns || save.isPending) return;
    try {
      const created = await save.mutateAsync({
        type: 'expense',
        amount_cents: cents,
        category_id: categoryId,
        description: null,
        occurred_on: todayISO(),
        ...columns,
      });
      buzz('done');
      if (paymentKey && chosen) AsyncStorage.setItem(paymentKey, chosen).catch(() => {});
      showToast({
        message: `${categoryName}: ${formatBRL(cents)} registrado.`,
        action: {
          label: 'Desfazer',
          onPress: async () => {
            try {
              await undoCreatedTransaction(created.id);
              showToast({ message: 'Pronto, desfeito.' });
            } catch {
              showToast({ message: 'Não deu para desfazer. Apague pelo Extrato.' });
            }
          },
        },
      });
      close();
    } catch {
      // A mensagem aparece embaixo (save.error).
    }
  };

  const loadError = categories.error ?? cards.error ?? accounts.error;
  const loading = !categories.data || !cards.data || !accounts.data || savedChoice === undefined;

  return (
    <View className="flex-1" style={{ paddingTop: insets.top + 12 }}>
      <View className="w-full max-w-[520px] flex-row items-center justify-between self-center px-5">
        <AppText variant="title">Gastei</AppText>
        <IconButton icon={X} label="Fechar" size="sm" onPress={close} />
      </View>

      {loadError ? (
        <View className="w-full max-w-[520px] self-center px-5 pt-6">
          <ErrorState message={friendlyError(loadError)} onRetry={() => [categories, cards, accounts].forEach((q) => q.refetch())} />
        </View>
      ) : loading ? (
        <View className="w-full max-w-[520px] self-center px-5 pt-6">
          <LoadingState />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View className="w-full max-w-[520px] gap-4 self-center px-5 pt-3">
            {/* Valor */}
            <View className="items-center gap-1" accessibilityLiveRegion="polite">
              <AppText
                className="font-display-bold text-[46px] leading-[54px]"
                style={{ color: cents ? colors.ink : colors.inkMuted }}
                accessibilityLabel={`Valor: ${formatBRL(cents)}`}>
                {formatBRL(cents)}
              </AppText>
              <AppText variant="caption" tone="muted">
                {cents ? 'Agora toque na categoria para salvar' : 'Digite o valor no teclado'}
              </AppText>
            </View>

            {/* Pagar com (lembra a última escolha) */}
            {options.length > 1 && <ChipSelect label="Pagar com" options={options} value={chosen} onChange={setPayment} />}

            {/* Categorias: tocar = salvar */}
            <View className="flex-row flex-wrap" style={{ marginHorizontal: -4 }}>
              {tiles.map((category) => {
                const Icon = categoryIcon(category.icon);
                const ready = cents > 0 && !save.isPending;
                return (
                  <View key={category.id} style={{ width: '25%', padding: 4 }}>
                    <Pressable
                      onPress={() => onCategory(category.id, category.name)}
                      disabled={!ready}
                      accessibilityRole="button"
                      accessibilityLabel={`Salvar ${formatBRL(cents)} em ${category.name}`}
                      accessibilityState={{ disabled: !ready }}
                      className="min-h-[82px] items-center justify-center gap-1.5 rounded-2xl px-1 py-2 active:scale-95"
                      style={{
                        backgroundColor: ready ? 'rgba(245,195,59,0.12)' : glass.fill,
                        borderWidth: 1,
                        borderColor: ready ? 'rgba(245,195,59,0.45)' : glass.border,
                        opacity: ready ? 1 : 0.55,
                      }}>
                      <Icon size={26} color={ready ? colors.primaryStrong : colors.inkMuted} strokeWidth={2} />
                      <AppText variant="caption" className="text-center font-sans-semibold" numberOfLines={2}>
                        {category.name}
                      </AppText>
                    </Pressable>
                  </View>
                );
              })}
            </View>

            {save.error && (
              <AppText tone="expense" accessibilityLiveRegion="polite">
                {friendlyError(save.error)}
              </AppText>
            )}

            {/* Teclado numérico do próprio app (grande, sem abrir o teclado do celular) */}
            <View className="flex-row flex-wrap" style={{ marginHorizontal: -4 }}>
              {KEYS.map((key) => (
                <View key={key} style={{ width: '33.333%', padding: 4 }}>
                  <Pressable
                    onPress={() => {
                      buzz('tap');
                      setCents((value) => pressKey(value, key));
                    }}
                    onLongPress={key === 'apagar' ? () => setCents(0) : undefined}
                    accessibilityRole="button"
                    accessibilityLabel={key === 'apagar' ? 'Apagar (segure para zerar)' : key}
                    className="h-[58px] items-center justify-center rounded-2xl active:opacity-60"
                    style={{ backgroundColor: glass.fill, borderWidth: 1, borderColor: glass.border }}>
                    {key === 'apagar' ? (
                      <Delete size={24} color={colors.ink} />
                    ) : (
                      <AppText className="font-display-bold text-[26px] leading-[32px]">{key}</AppText>
                    )}
                  </Pressable>
                </View>
              ))}
            </View>

            <View className="flex-row flex-wrap justify-center gap-x-5 gap-y-1">
              <Pressable
                onPress={() =>
                  router.replace({ pathname: '/novo-lancamento', params: cents ? { valor: String(cents) } : {} })
                }
                accessibilityRole="button"
                className="min-h-[40px] justify-center active:opacity-70">
                <AppText variant="label" tone="primary" className="font-sans-semibold">
                  Mais detalhes (data, parcelas)
                </AppText>
              </Pressable>
              <Pressable
                onPress={() => router.replace({ pathname: '/novo-lancamento', params: { tipo: 'entrada' } })}
                accessibilityRole="button"
                className="min-h-[40px] justify-center active:opacity-70">
                <AppText variant="label" tone="primary" className="font-sans-semibold">
                  Recebi dinheiro
                </AppText>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      )}
    </View>
  );
}
