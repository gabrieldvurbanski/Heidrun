import { View } from 'react-native';
import { router } from 'expo-router';
import { PiggyBank } from 'lucide-react-native';

import { EmptyState } from '@/components/empty-state';
import { ErrorState, LoadingState } from '@/components/load-state';
import { Screen, ScreenHeader } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { PrimaryButton } from '@/components/ui/primary-button';
import { friendlyError } from '@/features/finance/api';
import { useInvestmentMovements, useInvestments } from '@/features/investments/api';
import { InvestmentRow } from '@/features/investments/investment-row';
import { balancesById, summarize } from '@/features/investments/summary';
import type { Investment } from '@/lib/database.types';
import { formatMonthName, todayISO } from '@/lib/dates';
import { formatBRL, splitBRL } from '@/lib/money';

import { palette } from '@/theme/palette';
const CREAM = palette.onAmberMuted; // texto secundário sobre âmbar (cinza fica ilegível ali)

/** Investimentos: caixinhas (dinheiro guardado por objetivo) e aplicações. Nada daqui conta no orçamento. */
export default function InvestmentsScreen() {
  const investments = useInvestments();
  const movements = useInvestmentMovements();
  const today = todayISO();

  const list = investments.data ?? [];
  const balances = balancesById(movements.data ?? []);
  const boxes = list.filter((investment) => investment.kind === 'caixinha');
  const applications = list.filter((investment) => investment.kind !== 'caixinha');

  const openDetail = (investment: Investment) => router.push({ pathname: '/investimento', params: { id: investment.id } });

  return (
    <Screen stacked>
      <ScreenHeader title="Investimentos" />

      {investments.error || movements.error ? (
        <ErrorState
          message={friendlyError(investments.error ?? movements.error)}
          onRetry={() => {
            investments.refetch();
            movements.refetch();
          }}
        />
      ) : !investments.data || !movements.data ? (
        <LoadingState />
      ) : list.length === 0 ? (
        <View className="gap-4">
          <EmptyState
            icon={PiggyBank}
            title="Seu dinheiro guardado, num lugar só"
            description="Crie caixinhas para seus objetivos (viagem, reserva de emergência) e cadastre suas aplicações (poupança, CDB, Tesouro). Guardar dinheiro não conta como gasto no orçamento."
          />
          <PrimaryButton label="Criar caixinha ou aplicação" onPress={() => router.push('/investimento-editar')} />
        </View>
      ) : (
        <>
          <PortfolioCard summary={summarize(list, movements.data, today)} monthName={formatMonthName(today)} />

          {boxes.length > 0 && (
            <View className="gap-3">
              <AppText variant="heading">Caixinhas</AppText>
              {boxes.map((investment) => (
                <InvestmentRow
                  key={investment.id}
                  investment={investment}
                  balanceCents={balances.get(investment.id) ?? 0}
                  onPress={() => openDetail(investment)}
                />
              ))}
            </View>
          )}

          {applications.length > 0 && (
            <View className="gap-3">
              <AppText variant="heading">Aplicações</AppText>
              {applications.map((investment) => (
                <InvestmentRow
                  key={investment.id}
                  investment={investment}
                  balanceCents={balances.get(investment.id) ?? 0}
                  onPress={() => openDetail(investment)}
                />
              ))}
            </View>
          )}

          <PrimaryButton label="Nova caixinha ou aplicação" variant="ghost" onPress={() => router.push('/investimento-editar')} />
        </>
      )}
    </Screen>
  );
}

function PortfolioCard({ summary, monthName }: { summary: ReturnType<typeof summarize>; monthName: string }) {
  const headline = splitBRL(summary.totalCents);
  const saved = summary.savedInMonthCents;

  return (
    <Glass tint="amber" radius={32} className="gap-5 p-6">
      <View
        accessible
        accessibilityLabel={`Guardado e aplicado: ${formatBRL(summary.totalCents)}`}
        className="gap-1">
        <AppText variant="label" style={{ color: CREAM }}>
          Guardado e aplicado
        </AppText>
        <AppText variant="display" className="tabular-nums">
          {headline.main}
          <AppText variant="amount" style={{ color: CREAM }}>
            {headline.decimals}
          </AppText>
        </AppText>
      </View>

      <View className="flex-row gap-4">
        <View className="flex-1 gap-0.5">
          <AppText variant="caption" style={{ color: CREAM }}>
            {saved < 0 ? `Resgatado em ${monthName.toLowerCase()}` : `Guardado em ${monthName.toLowerCase()}`}
          </AppText>
          <AppText variant="label" className="tabular-nums">
            {formatBRL(Math.abs(saved))}
          </AppText>
        </View>
        <View className="flex-1 gap-0.5">
          <AppText variant="caption" style={{ color: CREAM }}>
            {summary.yieldCents < 0 ? 'Desvalorizou' : 'Rendeu até hoje'}
          </AppText>
          <AppText variant="label" tone={summary.yieldCents < 0 ? 'expense' : 'income'} className="tabular-nums">
            {summary.yieldCents < 0 ? '− ' : '+ '}
            {formatBRL(Math.abs(summary.yieldCents))}
          </AppText>
        </View>
      </View>
    </Glass>
  );
}
