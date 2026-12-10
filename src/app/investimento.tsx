import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';

import { ErrorState, LoadingState } from '@/components/load-state';
import { Screen, ScreenHeader } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { PrimaryButton } from '@/components/ui/primary-button';
import { friendlyError } from '@/features/finance/api';
import {
  useArchiveInvestment,
  useDeleteMovement,
  useInvestmentMovements,
  useInvestments,
} from '@/features/investments/api';
import { GoalBar, goalSentence } from '@/features/investments/investment-row';
import { INVESTMENT_KINDS } from '@/features/investments/kinds';
import { goalProgress, signedAmount, yieldOf } from '@/features/investments/summary';
import { confirmAction } from '@/lib/confirm';
import type { InvestmentMovement } from '@/lib/database.types';
import { formatRelativeDay, todayISO } from '@/lib/dates';
import { formatBRL, splitBRL } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';

import { palette } from '@/theme/palette';
const CREAM = palette.onAmberMuted;

/** Como cada movimentação aparece no histórico. */
function movementLabel(movement: InvestmentMovement): string {
  switch (movement.type) {
    case 'opening':
      return 'Saldo inicial';
    case 'deposit':
      return 'Guardou';
    case 'withdraw':
      return 'Resgatou';
    case 'adjust':
      return movement.amount_cents >= 0 ? 'Rendeu' : 'Desvalorizou';
  }
}

/** Detalhe de uma caixinha/aplicação: saldo, meta, guardar/resgatar e histórico. */
export default function InvestmentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const investments = useInvestments();
  const movements = useInvestmentMovements();
  const archive = useArchiveInvestment();
  const deleteMovement = useDeleteMovement();

  const investment = investments.data?.find((item) => item.id === id);
  const history = (movements.data ?? []).filter((movement) => movement.investment_id === id);
  const balance = history.reduce((sum, movement) => sum + signedAmount(movement), 0);
  const earned = yieldOf(history);
  const goal = investment ? goalProgress(investment, balance, todayISO()) : null;

  const go = (tipo: 'guardar' | 'resgatar' | 'atualizar') => router.push({ pathname: '/movimentacao', params: { id, tipo } });

  if (investments.error || movements.error) {
    return (
      <Screen stacked>
        <ScreenHeader title="Investimento" />
        <ErrorState
          message={friendlyError(investments.error ?? movements.error)}
          onRetry={() => {
            investments.refetch();
            movements.refetch();
          }}
        />
      </Screen>
    );
  }
  if (!investments.data || !movements.data) {
    return (
      <Screen stacked>
        <ScreenHeader title="Investimento" />
        <LoadingState />
      </Screen>
    );
  }
  if (!investment) {
    return (
      <Screen stacked>
        <ScreenHeader title="Investimento" />
        <AppText tone="muted">Não encontramos esta caixinha. Ela pode ter sido arquivada.</AppText>
      </Screen>
    );
  }

  const kind = INVESTMENT_KINDS[investment.kind];
  const headline = splitBRL(balance);

  return (
    <Screen stacked>
      <ScreenHeader title={investment.name} />

      <Glass tint="amber" radius={32} className="gap-5 p-6">
        <View accessible accessibilityLabel={`Saldo: ${formatBRL(balance)}`} className="gap-1">
          <AppText variant="label" style={{ color: CREAM }}>
            {kind.label} · saldo
          </AppText>
          <AppText variant="display" className="tabular-nums">
            {headline.main}
            <AppText variant="amount" style={{ color: CREAM }}>
              {headline.decimals}
            </AppText>
          </AppText>
          {earned !== 0 && (
            <AppText variant="label" tone={earned > 0 ? 'income' : 'expense'}>
              {earned > 0 ? `Rendeu ${formatBRL(earned)} até hoje` : `Desvalorizou ${formatBRL(-earned)}`}
            </AppText>
          )}
        </View>
        {goal && (
          <View className="gap-1.5">
            <GoalBar ratio={goal.ratio} reached={goal.reached} />
            <AppText variant="caption" style={{ color: CREAM }}>
              {goalSentence(goal, investment.target_date)} · meta {formatBRL(investment.target_cents ?? 0)}
            </AppText>
          </View>
        )}
      </Glass>

      <View className="gap-2">
        <View className="flex-row gap-2">
          <View className="flex-1">
            <PrimaryButton label="Guardar" onPress={() => go('guardar')} />
          </View>
          <View className="flex-1">
            <PrimaryButton label="Resgatar" variant="ghost" disabled={balance <= 0} onPress={() => go('resgatar')} />
          </View>
        </View>
        <PrimaryButton label="Atualizar valor (rendimento)" variant="ghost" onPress={() => go('atualizar')} />
      </View>

      <View className="gap-2">
        <AppText variant="heading">Histórico</AppText>
        {history.length === 0 ? (
          <AppText tone="muted">Nada por aqui ainda. Toque em “Guardar” para começar.</AppText>
        ) : (
          <Glass className="py-1">
            {history.map((movement, index) => (
              <MovementRow
                key={movement.id}
                movement={movement}
                isLast={index === history.length - 1}
                onDelete={() =>
                  confirmAction(
                    'Apagar do histórico?',
                    `${movementLabel(movement)} ${formatBRL(Math.abs(movement.amount_cents))} sai do histórico e o saldo é recalculado.`,
                    'Apagar',
                    () => deleteMovement.mutate(movement.id),
                  )
                }
              />
            ))}
          </Glass>
        )}
        {deleteMovement.error && <AppText tone="expense">{friendlyError(deleteMovement.error)}</AppText>}
      </View>

      <View className="flex-row gap-2">
        <View className="flex-1">
          <PrimaryButton
            label="Editar"
            variant="ghost"
            onPress={() => router.push({ pathname: '/investimento-editar', params: { id } })}
          />
        </View>
        <View className="flex-1">
          <PrimaryButton
            label="Arquivar"
            variant="danger"
            onPress={() =>
              confirmAction(
                'Arquivar?',
                balance > 0
                  ? `"${investment.name}" some da lista e o saldo de ${formatBRL(balance)} sai do total. Se o dinheiro saiu daí, use "Resgatar" antes.`
                  : `"${investment.name}" some da lista. O histórico continua guardado.`,
                'Arquivar',
                () => archive.mutate(investment.id, { onSuccess: () => router.back() }),
              )
            }
          />
        </View>
      </View>
      {archive.error && <AppText tone="expense">{friendlyError(archive.error)}</AppText>}
    </Screen>
  );
}

function MovementRow({ movement, isLast, onDelete }: { movement: InvestmentMovement; isLast: boolean; onDelete: () => void }) {
  const { colors } = useTheme();
  const value = signedAmount(movement);
  const label = movementLabel(movement);

  return (
    <View className={`flex-row items-center gap-3 px-4 py-3 ${isLast ? '' : 'border-b border-white/5'}`}>
      <View className="flex-1 gap-0.5">
        <AppText variant="bodyStrong">{label}</AppText>
        <AppText variant="caption" tone="muted" numberOfLines={1}>
          {formatRelativeDay(movement.occurred_on)}
          {movement.note ? ` · ${movement.note}` : ''}
        </AppText>
      </View>
      <AppText variant="label" tone={value >= 0 ? 'income' : 'expense'} className="tabular-nums">
        {value >= 0 ? '+ ' : '− '}
        {formatBRL(Math.abs(value))}
      </AppText>
      <Pressable
        onPress={onDelete}
        accessibilityRole="button"
        accessibilityLabel={`Apagar: ${label} de ${formatBRL(Math.abs(value))}`}
        hitSlop={10}
        className="h-8 w-8 items-center justify-center rounded-full active:opacity-60">
        <X size={16} color={colors.inkMuted} strokeWidth={2} />
      </Pressable>
    </View>
  );
}
