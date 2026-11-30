import { Alert, Platform, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, CreditCard as CreditCardIcon } from 'lucide-react-native';

import { EmptyState } from '@/components/empty-state';
import { ErrorState, LoadingState } from '@/components/load-state';
import { TOP_GAP } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { PrimaryButton } from '@/components/ui/primary-button';
import { HoloCard } from '@/features/cards/holo-card';
import { friendlyError, useArchiveCreditCard, useCreditCards, useOpenCardCharges } from '@/features/finance/api';
import { cardChargeDate, MAX_CARDS } from '@/features/finance/cards';
import type { CreditCard } from '@/lib/database.types';
import { todayISO } from '@/lib/dates';

function confirmArchive(name: string, onConfirm: () => void) {
  const message = `"${name}" some da lista e do "Pagar com". As compras já registradas continuam no histórico.`;
  if (Platform.OS === 'web') {
    if (window.confirm(message)) onConfirm();
    return;
  }
  Alert.alert('Arquivar cartão?', message, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Arquivar', style: 'destructive', onPress: onConfirm },
  ]);
}

/** Cartões de crédito: próxima fatura e limite usado de cada um. */
export default function CardsScreen() {
  const insets = useSafeAreaInsets();
  const today = todayISO();
  const cards = useCreditCards();
  const charges = useOpenCardCharges(today);
  const archive = useArchiveCreditCard();
  const list = cards.data ?? [];
  const isFull = list.length >= MAX_CARDS;

  return (
    <ScrollView contentContainerStyle={{ paddingTop: insets.top + TOP_GAP, paddingBottom: insets.bottom + 32 }}>
      <View className="w-full max-w-[520px] gap-6 self-center px-5">
        <View className="flex-row items-center gap-3">
          <IconButton icon={ChevronLeft} label="Voltar" size="sm" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          <AppText variant="title">Cartões</AppText>
        </View>
        <AppText tone="muted">
          Compras no cartão contam no mês em que a fatura vence, que é quando o dinheiro sai de verdade. Toque num
          cartão para ver o verso.
        </AppText>

        {cards.error ? (
          <ErrorState message={friendlyError(cards.error)} onRetry={() => cards.refetch()} />
        ) : !cards.data ? (
          <LoadingState />
        ) : list.length === 0 ? (
          <EmptyState
            icon={CreditCardIcon}
            title="Nenhum cartão ainda"
            description="Cadastre seus cartões com o dia de fechamento e de vencimento. Ao registrar um gasto, é só escolher o cartão."
          />
        ) : (
          list.map((card) => (
            <CardSummary
              key={card.id}
              card={card}
              today={today}
              charges={(charges.data ?? []).filter((c) => c.credit_card_id === card.id)}
              onEdit={() => router.push({ pathname: '/cartao', params: { id: card.id } })}
              onArchive={() => confirmArchive(card.name, () => archive.mutate(card.id))}
            />
          ))
        )}

        {archive.error && <AppText tone="expense">{friendlyError(archive.error)}</AppText>}

        <View className="gap-2">
          <PrimaryButton label="Novo cartão" disabled={isFull} onPress={() => router.push('/cartao')} />
          <AppText variant="caption" tone="muted" className="text-center">
            {list.length} de {MAX_CARDS} cartões{isFull ? '. Arquive um para cadastrar outro.' : ''}
          </AppText>
        </View>
      </View>
    </ScrollView>
  );
}

type CardSummaryProps = {
  card: CreditCard;
  today: string;
  charges: { amount_cents: number; charged_on: string }[];
  onEdit: () => void;
  onArchive: () => void;
};

function CardSummary({ card, today, charges, onEdit, onArchive }: CardSummaryProps) {
  // Faturas em aberto, agrupadas pelo vencimento.
  const byDue = new Map<string, number>();
  for (const charge of charges) byDue.set(charge.charged_on, (byDue.get(charge.charged_on) ?? 0) + charge.amount_cents);
  const upcoming = [...byDue.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([due, cents]) => ({ due, cents }));
  // Próxima fatura: a que vence primeiro a partir de hoje.
  const nextDue = upcoming[0]?.due ?? cardChargeDate(today, card);
  const nextBill = upcoming[0]?.cents ?? 0;
  const used = charges.reduce((sum, c) => sum + c.amount_cents, 0);

  return (
    <View className="gap-3">
      <HoloCard
        name={card.name}
        closingDay={card.closing_day}
        dueDay={card.due_day}
        nextDue={nextDue}
        nextBillCents={nextBill}
        usedCents={used}
        limitCents={card.limit_cents}
        upcoming={upcoming}
      />
      <View className="flex-row gap-2">
        <View className="flex-1">
          <PrimaryButton label="Editar" variant="ghost" onPress={onEdit} />
        </View>
        <View className="flex-1">
          <PrimaryButton label="Arquivar" variant="danger" onPress={onArchive} />
        </View>
      </View>
    </View>
  );
}
