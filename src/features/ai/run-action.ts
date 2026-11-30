/**
 * Executa uma ação da Heidi DEPOIS que a pessoa tocou em "Confirmar".
 * Usa os mesmos caminhos das telas normais (mesmas regras de segurança do banco, com o login da pessoa).
 */
import { useSaveBudget, useSaveTransaction } from '@/features/finance/api';
import { celebrate } from '@/features/heidi/celebrate';
import { useAddMovement, useSaveInvestment } from '@/features/investments/api';
import type { ActionPlan } from './actions';

export function useRunHeidiAction() {
  const saveTransaction = useSaveTransaction();
  const saveInvestment = useSaveInvestment();
  const addMovement = useAddMovement();
  const saveBudget = useSaveBudget();

  return async (plan: ActionPlan, userId: string) => {
    switch (plan.kind) {
      case 'transaction':
        await saveTransaction.mutateAsync(plan.insert);
        return;
      case 'create-investment':
        await saveInvestment.mutateAsync({ ...plan.insert, openingCents: plan.openingCents });
        return;
      case 'deposit':
        await addMovement.mutateAsync(plan.insert);
        if (plan.reachesGoal) celebrate(`Meta batida: ${plan.reachesGoal}!`);
        return;
      case 'budget':
        await saveBudget.mutateAsync({ userId, cents: plan.cents });
        return;
    }
  };
}
