/**
 * AS 5 ETAPAS (ordem de prioridades, ver docs/pesquisa-dicas.md):
 *   1. Fechar o mês no azul      2. Sair das dívidas caras      3. Montar a reserva
 *   4. Realizar objetivos        5. Fazer o patrimônio crescer
 * A pessoa está na PRIMEIRA etapa que ainda não cumpriu.
 */
import { addDays } from '@/lib/dates';
import type { Ctx } from './context';
import { PLANNING } from './references';

export type StageStep = 1 | 2 | 3 | 4 | 5;

export type Stage = { step: StageStep; title: string; body: string };

export const STAGE_TITLES: Record<StageStep, string> = {
  1: 'Fechar o mês no azul',
  2: 'Sair das dívidas caras',
  3: 'Montar a reserva de emergência',
  4: 'Realizar seus objetivos',
  5: 'Fazer o patrimônio crescer',
};

/** Faturas que vencem nos próximos 35 dias e quanto da renda sobra para elas (fora as contas fixas). */
export function billsPressure(ctx: Ctx, today: string) {
  const limit = addDays(today, 35);
  const soon = ctx.nextBills.filter((bill) => bill.due <= limit);
  const billsSoonCents = soon.reduce((sum, bill) => sum + bill.cents, 0);
  const available = ctx.income ? ctx.income - ctx.fixedOffCard : null;
  return { soon, billsSoonCents, available, doesntFit: available !== null && billsSoonCents > 0 && billsSoonCents > available };
}

/** Gastos acima da renda (pela média dos últimos meses ou pela projeção do mês). */
export function spendingAboveIncome(ctx: Ctx): { reference: number } | null {
  const reference = ctx.avgExpense ?? (ctx.elapsed >= 10 ? ctx.projection : null);
  if (!ctx.income || !reference || reference <= ctx.income) return null;
  return { reference };
}

export function debtCommitment(ctx: Ctx): number | null {
  return ctx.income && ctx.nextMonthDebt > 0 ? ctx.nextMonthDebt / ctx.income : null;
}

export function buildStage(ctx: Ctx, today: string): Stage {
  if (spendingAboveIncome(ctx)) {
    return { step: 1, title: STAGE_TITLES[1], body: 'Hoje sai mais do que entra. Tudo começa aqui: sem sobra no mês, não dá para guardar nem investir.' };
  }

  const commitment = debtCommitment(ctx);
  if (billsPressure(ctx, today).doesntFit || (commitment !== null && commitment > PLANNING.debtCommitmentMax)) {
    return { step: 2, title: STAGE_TITLES[2], body: 'Faturas e parcelas estão pesando na renda. Juro de cartão custa muito mais do que qualquer investimento rende, então quitar vem antes de guardar.' };
  }

  if (ctx.reserveMonths === null || ctx.reserveMonths < PLANNING.reserveMinMonths) {
    return { step: 3, title: STAGE_TITLES[3], body: `Meta: ${PLANNING.reserveMinMonths} a ${PLANNING.reserveIdealMonths} meses dos seus gastos essenciais guardados num lugar seguro e que dê para sacar na hora.` };
  }

  const openGoals = ctx.investments.filter((i) => i.target_cents && ctx.balanceOf(i.id) < i.target_cents);
  if (ctx.reserveMonths < PLANNING.reserveIdealMonths || openGoals.length > 0) {
    return {
      step: 4,
      title: STAGE_TITLES[4],
      body:
        ctx.reserveMonths < PLANNING.reserveIdealMonths
          ? `A reserva já cobre o mínimo. Agora, divida a sobra entre completar ${PLANNING.reserveIdealMonths} meses de reserva e as suas caixinhas.`
          : 'Base protegida. Agora a sobra vai para as caixinhas com meta e prazo.',
    };
  }

  return { step: 5, title: STAGE_TITLES[5], body: 'Mês no azul, sem dívidas caras e reserva completa. Daqui em diante é fazer o dinheiro trabalhar no longo prazo, com diversificação.' };
}
