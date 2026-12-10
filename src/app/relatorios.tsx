import { useState } from 'react';
import { View } from 'react-native';
import { Download } from 'lucide-react-native';

import { ErrorState, LoadingState } from '@/components/load-state';
import { Screen, ScreenHeader } from '@/components/screen';
import { SectionHeader } from '@/components/section-header';
import { AppText } from '@/components/ui/app-text';
import { ChipSelect } from '@/components/ui/chip-select';
import { Glass } from '@/components/ui/glass';
import { PrimaryButton } from '@/components/ui/primary-button';
import { CategoryRing } from '@/features/dashboard/category-donut';
import { friendlyError, useAccounts, useCategories, useCreditCards, useTransactionsBetween } from '@/features/finance/api';
import { categorySlices, inRange, totals } from '@/features/finance/summaries';
import { TransactionRow } from '@/features/finance/transaction-row';
import { MonthBars } from '@/features/reports/month-bars';
import {
  PERIOD_OPTIONS,
  buildCsv,
  chartMonths,
  csvFileName,
  fetchRange,
  filterByPayment,
  monthlyFlows,
  periodRange,
  topExpenses,
  type PeriodPreset,
} from '@/features/reports/report';
import { shareCsv } from '@/features/reports/share-csv';
import { formatBRDate, todayISO } from '@/lib/dates';
import { formatBRL, formatPercent } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';

import { palette } from '@/theme/palette';
/**
 * Relatórios: "onde eu mais gasto?" e "estou guardando ou não?", com filtro por período e por
 * conta/cartão, e exportação em CSV (abre no Excel e no Google Planilhas).
 */
export default function RelatoriosScreen() {
  const { colors } = useTheme();
  const today = todayISO();
  const [preset, setPreset] = useState<PeriodPreset>('mes');
  const [payment, setPayment] = useState('all');
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const period = periodRange(preset, today);
  const range = fetchRange(period);
  const transactions = useTransactionsBetween(range.from, range.to);
  const categories = useCategories();
  const accounts = useAccounts();
  const cards = useCreditCards();

  const queries = [transactions, categories, accounts, cards];
  const error = queries.find((query) => query.error)?.error;

  const paymentOptions = [
    { value: 'all', label: 'Tudo' },
    ...(accounts.data ?? []).map((account) => ({ value: `account:${account.id}`, label: account.name })),
    ...(cards.data ?? []).map((card) => ({ value: `card:${card.id}`, label: `${card.name} (cartão)` })),
  ];

  const header = (
    <>
      <ScreenHeader title="Relatórios" />
      <View className="gap-4">
        <ChipSelect
          label="Período"
          options={PERIOD_OPTIONS}
          value={preset}
          onChange={(value) => {
            setPreset(value as PeriodPreset);
            setExportMessage(null);
          }}
        />
        <ChipSelect
          label="Conta ou cartão"
          options={paymentOptions}
          value={payment}
          onChange={(value) => {
            setPayment(value);
            setExportMessage(null);
          }}
        />
      </View>
    </>
  );

  if (error) {
    return (
      <Screen stacked>
        {header}
        <ErrorState message={friendlyError(error)} onRetry={() => queries.forEach((query) => query.refetch())} />
      </Screen>
    );
  }
  if (!transactions.data || !categories.data || !accounts.data || !cards.data) {
    return (
      <Screen stacked>
        {header}
        <LoadingState />
      </Screen>
    );
  }

  const filtered = filterByPayment(transactions.data, payment);
  const inPeriod = inRange(filtered, period.from, period.to);
  const { incomeCents, expenseCents } = totals(inPeriod);
  const balance = incomeCents - expenseCents;
  const flows = monthlyFlows(filtered, period.endMonth, chartMonths(period), today);
  const slices = categorySlices(inPeriod, categories.data, { maxNamed: 5 });
  const biggest = topExpenses(inPeriod);
  const categoryName = (id: string | null) => categories.data?.find((category) => category.id === id)?.name ?? 'Sem categoria';
  const periodLabel = `${formatBRDate(period.from)} a ${formatBRDate(period.to)}`;

  const onExport = async () => {
    const csv = buildCsv(inPeriod, { categories: categories.data!, accounts: accounts.data!, cards: cards.data! });
    try {
      const shared = await shareCsv(csvFileName(period), csv);
      setExportMessage(shared ? `Arquivo pronto: ${inPeriod.length} lançamentos.` : null);
    } catch {
      setExportMessage('Não deu para exportar agora. Tente de novo.');
    }
  };

  return (
    <Screen stacked>
      {header}

      {/* Resumo do período */}
      <Glass tint="amber" className="gap-3 p-5">
        <AppText variant="caption" style={{ color: palette.onAmberMuted }}>
          {periodLabel}
        </AppText>
        <View className="flex-row gap-4">
          <View className="flex-1">
            <AppText variant="caption" style={{ color: palette.onAmberMuted }}>
              Entradas
            </AppText>
            <AppText variant="bodyStrong" tone="income">
              {formatBRL(incomeCents)}
            </AppText>
          </View>
          <View className="flex-1">
            <AppText variant="caption" style={{ color: palette.onAmberMuted }}>
              Saídas
            </AppText>
            <AppText variant="bodyStrong" tone="expense">
              {formatBRL(expenseCents)}
            </AppText>
          </View>
        </View>
        <View>
          <AppText variant="caption" style={{ color: palette.onAmberMuted }}>
            {balance >= 0 ? 'Sobrou' : 'Faltou'}
          </AppText>
          <AppText variant="amount">{formatBRL(Math.abs(balance))}</AppText>
          {incomeCents > 0 && balance > 0 && (
            <AppText variant="caption" style={{ color: palette.onAmberMuted }}>
              {formatPercent(balance / incomeCents)} do que entrou
            </AppText>
          )}
        </View>
      </Glass>

      <View>
        <SectionHeader title="Entradas × saídas por mês" />
        <MonthBars key={`${preset}-${payment}`} data={flows} />
      </View>

      <View>
        <SectionHeader title="Para onde foi" />
        <CategoryRing key={`${preset}-${payment}`} slices={slices} totalLabel="Gasto no período" emptyText="Nenhum gasto neste período." />
      </View>

      <View>
        <SectionHeader title="Maiores gastos" />
        <Glass className="py-1">
          {biggest.length === 0 ? (
            <AppText tone="muted" className="px-4 py-5">
              Nenhum gasto neste período.
            </AppText>
          ) : (
            biggest.map((transaction, index) => (
              <TransactionRow
                key={transaction.id}
                transaction={transaction}
                categoryName={categoryName(transaction.category_id)}
                meta={formatBRDate(transaction.charged_on)}
                isLast={index === biggest.length - 1}
              />
            ))
          )}
        </Glass>
      </View>

      <View className="gap-2">
        <SectionHeader title="Exportar" />
        <AppText tone="muted">
          Planilha (CSV) com os {inPeriod.length} lançamentos deste filtro. Abre no Excel e no Google Planilhas.
        </AppText>
        <PrimaryButton label="Exportar CSV" variant="ghost" onPress={onExport} disabled={inPeriod.length === 0} />
        {exportMessage && (
          <View className="flex-row items-center gap-1.5" accessibilityLiveRegion="polite">
            <Download size={14} color={colors.inkMuted} />
            <AppText variant="caption" tone="muted">
              {exportMessage}
            </AppText>
          </View>
        )}
      </View>

      <AppText variant="caption" tone="muted">
        Compras no cartão contam no mês em que a fatura vence. Guardar em caixinha não conta como saída.
      </AppText>
    </Screen>
  );
}
