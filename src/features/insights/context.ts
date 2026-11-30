/**
 * NÚMEROS DE APOIO: tudo que as regras precisam saber sobre a pessoa,
 * calculado uma vez a partir dos dados (gastos, renda, cartões, caixinhas, investimentos).
 */
import type { GoalId, InvestmentKind } from '@/lib/database.types';
import { dayOf, formatMonthName, monthEnd, monthStart } from '@/lib/dates';
import { cardsById, upcomingThisMonth } from '@/features/finance/commitments';
import { balancesById, signedAmount } from '@/features/investments/summary';
import type { Stage } from './stage';
import type { Insight, InsightInput, Movement } from './types';

export const sumExpenses = (items: Movement[]) =>
  items.reduce((sum, item) => (item.type === 'expense' ? sum + item.amount_cents : sum), 0);
const sumIncome = (items: Movement[]) =>
  items.reduce((sum, item) => (item.type === 'income' ? sum + item.amount_cents : sum), 0);

/** Caixinhas com estes nomes contam como a reserva de emergência. */
const RESERVE_NAME = /reserva|emerg[eê]ncia/i;
/** Renda variável e cripto: oscilam, não servem de reserva. */
const RISKY_KINDS: InvestmentKind[] = ['acoes', 'cripto'];
/** Cobertos pelo FGC (o app não sabe a instituição; Tesouro é garantido pelo governo). */
const FGC_KINDS: InvestmentKind[] = ['poupanca', 'cdb'];

export function buildContext(input: InsightInput) {
  const { today, transactions } = input;
  const start = monthStart(today);
  const end = monthEnd(today);

  // ---------------- Gastos do mês ----------------
  const monthItems = transactions.filter((t) => t.charged_on >= start && t.charged_on <= end);
  const spentSoFar = sumExpenses(monthItems.filter((t) => t.charged_on <= today));
  const upcomingCents = upcomingThisMonth(input.rules, monthItems, today, cardsById(input.cards)).reduce(
    (sum, u) => sum + u.amountCents,
    0,
  );

  // Projeção do mês: o fixo (contas fixas e parcelas) conta inteiro; o variável segue o ritmo atual.
  const isFixed = (t: Movement) => Boolean(t.recurring_rule_id || t.installment_group_id);
  const fixedSoFar = sumExpenses(monthItems.filter((t) => t.charged_on <= today && isFixed(t)));
  const variableSoFar = spentSoFar - fixedSoFar;
  const elapsed = dayOf(today);
  const daysInMonth = dayOf(end);
  const projection = fixedSoFar + upcomingCents + Math.round((variableSoFar / elapsed) * daysInMonth);

  // Os 3 meses completos anteriores (só os que tiveram gastos registrados).
  const previousMonths = [1, 2, 3]
    .map((offset) => {
      const from = monthStart(today, -offset);
      return transactions.filter((t) => t.charged_on >= from && t.charged_on <= monthEnd(from));
    })
    .filter((items) => sumExpenses(items) > 0);
  const average = (pick: (items: Movement[]) => number) =>
    previousMonths.length ? Math.round(previousMonths.reduce((sum, items) => sum + pick(items), 0) / previousMonths.length) : null;
  const avgExpense = average(sumExpenses);

  const groupOf = new Map(input.categories.map((c) => [c.id, c.budget_group]));
  const byGroup = (items: Movement[], group: string) =>
    sumExpenses(items.filter((t) => t.category_id && groupOf.get(t.category_id) === group));

  // ---------------- Renda ----------------
  // A soma dos recebimentos cadastrados (se houver); senão, o valor do perfil.
  const activeIncomeRules = input.rules.filter((r) => r.type === 'income' && (!r.ends_on || r.ends_on >= today));
  const incomeFromRules = activeIncomeRules.reduce((sum, r) => sum + r.amount_cents, 0);
  const income = incomeFromRules > 0 ? incomeFromRules : input.profile.monthly_income_cents;
  const incomeArrivedThisMonth = sumIncome(monthItems.filter((t) => t.charged_on <= today));

  // Gastos essenciais por mês (base da reserva). Sem histórico, estima.
  const essentialAvg = average((items) => byGroup(items, 'essential'));
  const essentialMonthly =
    essentialAvg || (avgExpense ? Math.round(avgExpense * 0.6) : income ? Math.round(income * 0.5) : null);
  const essentialIsEstimate = !essentialAvg;

  // ---------------- Contas fixas ----------------
  const activeExpenseRules = input.rules.filter((r) => r.type === 'expense' && (!r.ends_on || r.ends_on >= today));
  const fixedMonthly = activeExpenseRules.reduce((sum, r) => sum + r.amount_cents, 0);
  const fixedOffCard = activeExpenseRules.filter((r) => !r.credit_card_id).reduce((sum, r) => sum + r.amount_cents, 0);

  // ---------------- Cartões e dívidas ----------------
  // Cobranças de cartão de hoje em diante: as deste mês + as dos próximos meses.
  const cardChargesAhead = [
    ...monthItems.filter((t) => t.credit_card_id && t.type === 'expense' && t.charged_on >= today),
    ...input.futureInstallments.filter((f) => f.credit_card_id),
  ].map((t) => ({ cardId: t.credit_card_id as string, due: t.charged_on, cents: t.amount_cents }));

  // Próxima fatura de cada cartão (a que vence primeiro).
  const nextBills = (input.cards ?? [])
    .map((card) => {
      const charges = cardChargesAhead.filter((c) => c.cardId === card.id);
      const due = charges.map((c) => c.due).sort()[0];
      if (!due) return null;
      const cents = charges.filter((c) => c.due === due).reduce((sum, c) => sum + c.cents, 0);
      const openCents = charges.reduce((sum, c) => sum + c.cents, 0);
      return { card, due, cents, openCents };
    })
    .filter((bill) => bill !== null);

  // Comprometido no próximo mês: parcelas + faturas que vencem nele.
  const nextMonth = monthStart(today, 1);
  const nextMonthDebt = input.futureInstallments
    .filter((f) => f.charged_on >= nextMonth && f.charged_on <= monthEnd(nextMonth))
    .filter((f) => f.installment_group_id || f.credit_card_id)
    .reduce((sum, f) => sum + f.amount_cents, 0);

  // ---------------- Patrimônio (caixinhas e aplicações) ----------------
  const investments = input.investments ?? [];
  const activeIds = new Set(investments.map((i) => i.id));
  const movements = (input.investmentMovements ?? []).filter((m) => activeIds.has(m.investment_id) && m.occurred_on <= today);
  const balances = balancesById(movements);
  const balanceOf = (id: string) => balances.get(id) ?? 0;
  const sumKinds = (kinds: InvestmentKind[]) =>
    investments.filter((i) => kinds.includes(i.kind)).reduce((sum, i) => sum + balanceOf(i.id), 0);
  const totalInvested = investments.reduce((sum, i) => sum + balanceOf(i.id), 0);

  // Reserva: a caixinha "Reserva..." ou, sem ela, uma estimativa (poupança + caixinhas sem prazo).
  const named = investments.filter((i) => RESERVE_NAME.test(i.name));
  const reserveSources = named.length
    ? named
    : investments.filter((i) => i.kind === 'poupanca' || (i.kind === 'caixinha' && !i.target_date));
  const reserveCents = reserveSources.reduce((sum, i) => sum + balanceOf(i.id), 0);
  const reserveIsNamed = named.length > 0;
  const reserveMonths = essentialMonthly ? reserveCents / essentialMonthly : null;

  // Quanto a pessoa GUARDA por mês de fato (depósitos − resgates; rendimento e saldo inicial não contam).
  const savingMoves = movements.filter((m) => m.type === 'deposit' || m.type === 'withdraw');
  const savedIn = (from: string) =>
    savingMoves.filter((m) => m.occurred_on >= from && m.occurred_on <= monthEnd(from)).reduce((s, m) => s + signedAmount(m), 0);
  const firstSaving = savingMoves.map((m) => m.occurred_on).sort()[0];
  // Meses completos desde o primeiro depósito (até 3), para não "punir" quem começou agora.
  const completeMonths = [1, 2, 3].map((offset) => monthStart(today, -offset)).filter((m) => firstSaving && m >= monthStart(firstSaving));
  const savedAvg = completeMonths.length
    ? Math.round(completeMonths.reduce((sum, m) => sum + savedIn(m), 0) / completeMonths.length)
    : null;
  const savedThisMonth = savedIn(start);
  const withdrawnThisMonth = savingMoves
    .filter((m) => m.type === 'withdraw' && m.occurred_on >= start)
    .reduce((sum, m) => sum + m.amount_cents, 0);

  // Patrimônio guardado há 3 meses (para ver se está crescendo).
  const threeMonthsAgo = monthStart(today, -2); // início do antepenúltimo mês
  const investedBefore = movements.filter((m) => m.occurred_on < threeMonthsAgo).reduce((sum, m) => sum + signedAmount(m), 0);

  return {
    monthItems,
    spentSoFar,
    upcomingCents,
    projection,
    elapsed,
    daysInMonth,
    previousMonths,
    average,
    avgExpense,
    byGroup,
    activeIncomeRules,
    income,
    incomeArrivedThisMonth,
    essentialMonthly,
    essentialIsEstimate,
    fixedMonthly,
    fixedOffCard,
    nextBills,
    nextMonth,
    nextMonthDebt,
    investments,
    movements,
    balanceOf,
    totalInvested,
    riskyCents: sumKinds(RISKY_KINDS),
    fgcCoveredCents: sumKinds(FGC_KINDS),
    savingsAccountCents: sumKinds(['poupanca']),
    reserveCents,
    reserveIsNamed,
    reserveMonths,
    savedAvg,
    savedThisMonth,
    withdrawnThisMonth,
    investedBefore,
    budget: input.profile.monthly_budget_cents,
    goals: new Set<GoalId>(input.profile.goals),
    monthName: formatMonthName(today).toLowerCase(),
  };
}

export type Ctx = ReturnType<typeof buildContext>;

/** Uma regra olha os dados e decide se tem algo a dizer (uma dica, várias, ou nada). */
/** O contexto que as regras recebem: os números + a etapa em que a pessoa está. */
export type RuleCtx = Ctx & { stage: Stage };
export type Rule = (input: InsightInput, ctx: RuleCtx) => Insight | Insight[] | null;
