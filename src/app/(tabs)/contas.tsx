import { View } from 'react-native';
import { router } from 'expo-router';

import { ErrorState, LoadingState } from '@/components/load-state';
import { Screen } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { PrimaryButton } from '@/components/ui/primary-button';
import { BillList } from '@/features/simple/bill-list';
import { useBills } from '@/features/simple/use-bills';
import { friendlyError } from '@/features/finance/api';
import { formatBRL } from '@/lib/money';

import { palette } from '@/theme/palette';
/** Contas a pagar: faturas dos cartões e contas fixas dos próximos 40 dias, por data de vencimento. */
export default function BillsScreen() {
  const { bills, error, retry } = useBills(40);
  const total = (bills ?? []).reduce((sum, bill) => sum + bill.amountCents, 0);

  return (
    <Screen>
      <View className="gap-1">
        <AppText variant="title">Contas a pagar</AppText>
        <AppText tone="muted">Faturas e contas fixas dos próximos 40 dias.</AppText>
      </View>

      {error ? (
        <ErrorState message={friendlyError(error)} onRetry={retry} />
      ) : !bills ? (
        <LoadingState />
      ) : bills.length ? (
        <>
          <Glass tint="amber" radius={20} className="gap-0.5 px-5 py-4">
            <AppText variant="caption" style={{ color: palette.onAmberMuted }}>
              Total a pagar nos próximos dias
            </AppText>
            <AppText variant="amount">{formatBRL(total)}</AppText>
          </Glass>
          <Glass className="py-1">
            <BillList bills={bills} />
          </Glass>
          <AppText variant="caption" tone="muted">
            Fatura &quot;ainda aberta&quot; continua recebendo as compras novas até fechar.
          </AppText>
        </>
      ) : (
        <Glass className="gap-1 p-5">
          <AppText variant="bodyStrong">Nenhuma conta nos próximos dias</AppText>
          <AppText tone="muted">Cadastre o cartão e as contas fixas (luz, água, aluguel) para elas aparecerem aqui.</AppText>
        </Glass>
      )}

      <View className="gap-2">
        <PrimaryButton label="Cartões" variant="ghost" onPress={() => router.push('/cartoes')} />
        <PrimaryButton label="Contas fixas" variant="ghost" onPress={() => router.push('/contas-fixas')} />
        <PrimaryButton label="Recebimentos (salário)" variant="ghost" onPress={() => router.push('/recebimentos')} />
      </View>
    </Screen>
  );
}
