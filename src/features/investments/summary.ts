import type { Investment, InvestmentMovement } from '@/lib/database.types';

/**
 * Cálculos puros das caixinhas e aplicações (sem banco, fáceis de testar).
 * O saldo é sempre a soma das movimentações.
 */

/** Quanto a movimentação muda o saldo: guardar soma, resgatar subtrai, ajuste vem com sinal. */
export function signedAmount(movement: Pick<InvestmentMovement, 'type' | 'amount_cents'>): number {
  return movement.type === 'withdraw' ? -movement.amount_cents : movement.amount_cents;
}

/** Só os campos que os cálculos usam (assim o motor de dicas pode reaproveitar). */
export type MovementLike = Pick<InvestmentMovement, 'investment_id' | 'type' | 'amount_cents' | 'occurred_on'>;

/** Saldo de cada caixinha/aplicação, pelo id. */
export function balancesById(movements: MovementLike[]): Map<string, number> {
  const balances = new Map<string, number>();
  for (const movement of movements) {
    balances.set(movement.investment_id, (balances.get(movement.investment_id) ?? 0) + signedAmount(movement));
  }
  return balances;
}

/** Quanto rendeu (ou perdeu) no total: a soma dos ajustes de valor. */
export function yieldOf(movements: MovementLike[]): number {
  return movements.filter((m) => m.type === 'adjust').reduce((sum, m) => sum + m.amount_cents, 0);
}

export type PortfolioSummary = {
  /** Tudo que está guardado/aplicado hoje. */
  totalCents: number;
  /** Guardado no mês (depósitos − resgates). Rendimento e saldo inicial não contam: não saíram do seu bolso neste mês. */
  savedInMonthCents: number;
  /** Rendimento acumulado de tudo. */
  yieldCents: number;
};

/** Resumo do topo da aba Investimentos. `monthISO` = qualquer dia do mês ('AAAA-MM-DD'). */
export function summarize(investments: Pick<Investment, 'id'>[], movements: MovementLike[], monthISO: string): PortfolioSummary {
  const active = new Set(investments.map((investment) => investment.id));
  const mine = movements.filter((movement) => active.has(movement.investment_id));
  const month = monthISO.slice(0, 7);
  const savedInMonthCents = mine
    .filter((m) => (m.type === 'deposit' || m.type === 'withdraw') && m.occurred_on.slice(0, 7) === month)
    .reduce((sum, m) => sum + signedAmount(m), 0);

  return {
    totalCents: mine.reduce((sum, m) => sum + signedAmount(m), 0),
    savedInMonthCents,
    yieldCents: yieldOf(mine),
  };
}

export type GoalProgress = {
  /** 0..1 (para a barra). */
  ratio: number;
  /** Quanto falta para a meta (0 se já chegou). */
  remainingCents: number;
  reached: boolean;
  /** Quanto guardar por mês para chegar na data (null sem data ou com prazo vencido). */
  monthlyCents: number | null;
  /** Meses até a data da meta, contando o atual (null sem data). */
  monthsLeft: number | null;
};

/** Progresso da meta. Null quando a caixinha/aplicação não tem meta. */
export function goalProgress(
  investment: Pick<Investment, 'target_cents' | 'target_date'>,
  balanceCents: number,
  todayISO: string,
): GoalProgress | null {
  const target = investment.target_cents;
  if (!target) return null;

  const remainingCents = Math.max(target - balanceCents, 0);
  const reached = remainingCents === 0;
  let monthsLeft: number | null = null;
  let monthlyCents: number | null = null;

  if (investment.target_date) {
    const [ty, tm] = investment.target_date.split('-').map(Number);
    const [y, m] = todayISO.split('-').map(Number);
    // Ex.: hoje em novembro e meta em janeiro = nov, dez, jan = 3 meses para guardar.
    monthsLeft = ty * 12 + tm - (y * 12 + m) + 1;
    if (investment.target_date >= todayISO && !reached) {
      // Arredonda para cima, para não faltar centavo no fim.
      monthlyCents = Math.ceil(remainingCents / Math.max(monthsLeft, 1));
    }
  }

  return { ratio: Math.min(Math.max(balanceCents, 0) / target, 1), remainingCents, reached, monthlyCents, monthsLeft };
}
