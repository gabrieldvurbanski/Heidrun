/**
 * MOTOR DE DICAS
 *
 * Olha TUDO o que a pessoa registrou (gastos, entradas, contas fixas, cartões, parcelas,
 * caixinhas e investimentos), descobre em qual das 5 etapas ela está (stage.ts) e roda
 * as regras de cada assunto:
 *   rules/orcamento.ts  → o mês, as categorias, a renda
 *   rules/dividas.ts    → faturas, limite, parcelas, renda comprometida
 *   rules/patrimonio.ts → reserva, quanto guarda, metas, onde o dinheiro está
 *
 * Cada dica traz o "por quê" e a fonte. A base de tudo está em docs/pesquisa-dicas.md.
 * Tudo aqui é PURO (sem tela, sem banco) e testado em engine.test.ts.
 */
import { buildContext, type Rule } from './context';
import * as debts from './rules/dividas';
import * as budget from './rules/orcamento';
import * as wealth from './rules/patrimonio';
import { buildStage, type Stage } from './stage';
import type { Insight, InsightInput } from './types';

export type { Insight, InsightInput, InsightKind } from './types';
export type { Stage } from './stage';

const RULES: Rule[] = [
  // Orçamento
  budget.budgetOver, budget.spendingOverIncome, budget.budgetPace, budget.gettingStarted, budget.categoryLimits, budget.categorySpike,
  budget.fixedCosts, budget.purchaseGoal, budget.nextIncome, budget.fiftyThirtyTwenty, budget.noFixedCosts,
  budget.onTrack, budget.organizeHome,
  // Dívidas
  debts.cardBills, debts.debtCommitmentRule, debts.futureInstallments, debts.cardLimit,
  // Patrimônio
  wealth.eatingWealth, wealth.emergencyReserve, wealth.riskBeforeReserve, wealth.payYourselfFirst,
  wealth.seasonalExpenses, wealth.goalPace, wealth.savingsRate, wealth.savingsVsSelic, wealth.fgcConcentration,
  wealth.investing, wealth.wealthGrowth, wealth.staleValuation,
];

export type TipsPlan = { stage: Stage; insights: Insight[] };

/** Etapa atual + todas as dicas, da mais importante para a menos importante. */
export function buildTipsPlan(input: InsightInput): TipsPlan {
  const numbers = buildContext(input);
  const stage = buildStage(numbers, input.today);
  const ctx = { ...numbers, stage };
  const insights = RULES.flatMap((rule) => {
    const result = rule(input, ctx);
    return result === null ? [] : Array.isArray(result) ? result : [result];
  });
  return { stage, insights: insights.sort((a, b) => b.priority - a.priority) };
}

/** Só as dicas (atalho usado pelo painel e pelos testes). */
export function buildInsights(input: InsightInput): Insight[] {
  return buildTipsPlan(input).insights;
}
