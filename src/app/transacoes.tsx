import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { ChevronLeft, ChevronRight, ReceiptText } from 'lucide-react-native';

import { EmptyState } from '@/components/empty-state';
import { ErrorState, LoadingState } from '@/components/load-state';
import { Screen, ScreenHeader } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { IconButton } from '@/components/ui/icon-button';
import { PrimaryButton } from '@/components/ui/primary-button';
import { friendlyError, useCategories, useCreditCards, useTransactionsBetween } from '@/features/finance/api';
import { totals } from '@/features/finance/summaries';
import { TransactionRow } from '@/features/finance/transaction-row';
import type { Transaction } from '@/lib/database.types';
import { formatMonthName, formatRelativeDay, formatShortDate, monthEnd, monthStart, todayISO } from '@/lib/dates';
import { formatBRL } from '@/lib/money';

type Bill = { key: string; cardId: string; due: string; items: Transaction[]; totalCents: number };

/** Compras no cartão agrupadas por fatura (cartão + vencimento), da que vence antes para a que vence depois. */
function groupByBill(items: Transaction[]): Bill[] {
  const bills = new Map<string, Bill>();
  for (const item of items) {
    if (!item.credit_card_id) continue;
    const key = `${item.credit_card_id}-${item.charged_on}`;
    const bill = bills.get(key) ?? { key, cardId: item.credit_card_id, due: item.charged_on, items: [], totalCents: 0 };
    bill.items.push(item);
    bill.totalCents += item.amount_cents;
    bills.set(key, bill);
  }
  return [...bills.values()].sort((a, b) => (a.due < b.due ? -1 : 1));
}

/** Agrupa os lançamentos por dia, mantendo a ordem (mais novo primeiro). */
function groupByDay(items: Transaction[]): { day: string; items: Transaction[] }[] {
  const groups: { day: string; items: Transaction[] }[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.day === item.occurred_on) last.items.push(item);
    else groups.push({ day: item.occurred_on, items: [item] });
  }
  return groups;
}

/** Extrato: todos os lançamentos de um mês, com navegação entre meses. */
export default function StatementScreen() {
  const currentMonth = monthStart(todayISO());
  const [month, setMonth] = useState(currentMonth);
  const isCurrentMonth = month === currentMonth;
  // Dá para ver até 12 meses à frente (faturas e parcelas futuras).
  const isLastMonth = month >= monthStart(currentMonth, 12);

  const transactions = useTransactionsBetween(month, monthEnd(month));
  const categories = useCategories();
  const cards = useCreditCards();
  const cardName = (id: string) => cards.data?.find((card) => card.id === id)?.name ?? 'Cartão';

  const categoryNames = new Map((categories.data ?? []).map((category) => [category.id, category.name]));
  const categoryName = (id: string | null) => (id ? categoryNames.get(id) : undefined) ?? 'Sem categoria';
  const year = month.slice(0, 4);
  const monthTitle = `${formatMonthName(month)}${year !== currentMonth.slice(0, 4) ? ` de ${year}` : ''}`;

  return (
    <Screen stacked>
      <ScreenHeader title="Extrato" />

      <View className="flex-row items-center justify-between">
        <IconButton icon={ChevronLeft} label="Mês anterior" size="sm" onPress={() => setMonth(monthStart(month, -1))} />
        <AppText variant="heading" accessibilityRole="header">
          {monthTitle}
        </AppText>
        <View style={{ opacity: isLastMonth ? 0.3 : 1 }} pointerEvents={isLastMonth ? 'none' : 'auto'}>
          <IconButton icon={ChevronRight} label="Próximo mês" size="sm" onPress={() => setMonth(monthStart(month, 1))} />
        </View>
      </View>

      {transactions.error || categories.error ? (
        <ErrorState
          message={friendlyError(transactions.error ?? categories.error)}
          onRetry={() => {
            transactions.refetch();
            categories.refetch();
          }}
        />
      ) : !transactions.data || !categories.data ? (
        <LoadingState />
      ) : transactions.data.length === 0 ? (
        <View className="gap-4">
          <EmptyState
            icon={ReceiptText}
            title={`Nada em ${formatMonthName(month).toLowerCase()}`}
            description={
              isCurrentMonth
                ? 'Registre seu primeiro gasto do mês pelo botão +.'
                : month > currentMonth
                  ? 'Nenhuma parcela ou fatura cobrada neste mês ainda.'
                  : 'Nenhum lançamento neste mês.'
            }
          />
          {isCurrentMonth && <PrimaryButton label="Registrar gasto" onPress={() => router.push('/novo-lancamento')} />}
        </View>
      ) : (
        <>
          <MonthTotals items={transactions.data} />
          {/* Faturas dos cartões que vencem neste mês */}
          {groupByBill(transactions.data).map((bill) => (
            <View key={bill.key} className="gap-2">
              <View className="flex-row items-baseline justify-between">
                <AppText variant="label" tone="muted">
                  Fatura {cardName(bill.cardId)} · vence {formatShortDate(bill.due)}
                </AppText>
                <AppText variant="label" tone="expense" className="tabular-nums">
                  − {formatBRL(bill.totalCents)}
                </AppText>
              </View>
              <Glass className="py-1">
                {bill.items.map((item, index) => (
                  <TransactionRow
                    key={item.id}
                    transaction={item}
                    categoryName={categoryName(item.category_id)}
                    meta={`compra ${item.occurred_on.slice(8, 10)}/${item.occurred_on.slice(5, 7)}`}
                    isLast={index === bill.items.length - 1}
                  />
                ))}
              </Glass>
            </View>
          ))}

          {/* O resto, dia a dia */}
          {groupByDay(transactions.data.filter((item) => !item.credit_card_id)).map((group) => (
            <View key={group.day} className="gap-2">
              <AppText variant="label" tone="muted">
                {formatRelativeDay(group.day)}
              </AppText>
              <Glass className="py-1">
                {group.items.map((item, index) => (
                  <TransactionRow
                    key={item.id}
                    transaction={item}
                    categoryName={categoryName(item.category_id)}
                    meta={item.charged_on > todayISO() ? 'a vencer' : item.recurring_rule_id ? 'conta fixa' : undefined}
                    isLast={index === group.items.length - 1}
                  />
                ))}
              </Glass>
            </View>
          ))}
        </>
      )}
    </Screen>
  );
}

function MonthTotals({ items }: { items: Transaction[] }) {
  const { incomeCents, expenseCents } = totals(items);
  const balance = incomeCents - expenseCents;

  return (
    <Glass className="flex-row p-4">
      <View className="flex-1 gap-0.5">
        <AppText variant="caption" tone="muted">
          Entrou
        </AppText>
        <AppText variant="label" tone="income" className="tabular-nums">
          + {formatBRL(incomeCents)}
        </AppText>
      </View>
      <View className="flex-1 gap-0.5">
        <AppText variant="caption" tone="muted">
          Saiu
        </AppText>
        <AppText variant="label" tone="expense" className="tabular-nums">
          − {formatBRL(expenseCents)}
        </AppText>
      </View>
      <View className="flex-1 gap-0.5">
        <AppText variant="caption" tone="muted">
          Saldo
        </AppText>
        <AppText variant="label" tone={balance >= 0 ? 'default' : 'expense'} className="tabular-nums">
          {balance < 0 ? '− ' : ''}
          {formatBRL(Math.abs(balance))}
        </AppText>
      </View>
    </Glass>
  );
}
