/**
 * MOTOR DE DICAS
 *
 * Cada regra é uma função pequena: olha o perfil + os gastos e decide se tem algo a dizer.
 * Tudo aqui é PURO (sem tela, sem banco) e testado em engine.test.ts.
 *
 * Tipos de dica:
 *   alert = perigo/atenção (aparece primeiro)
 *   tip   = oportunidade ou orientação
 *   win   = está indo bem (reforço positivo)
 */
import type { Category, CreditCard, GoalId, RecurringRule, Transaction, UserSettings } from '@/lib/database.types';
import { dayOf, daysLeftInMonth, formatMonthName, formatShortDate, monthEnd, monthStart, parseISODate } from '@/lib/dates';
import { formatBRLWhole as brl, formatPercent } from '@/lib/money';
import { occurrenceIn } from '@/features/finance/cards';
import { cardsById, upcomingThisMonth } from '@/features/finance/commitments';

export type InsightKind = 'alert' | 'tip' | 'win';
export type Insight = { id: string; kind: InsightKind; title: string; body: string; priority: number };

type Movement = Pick<
  Transaction,
  'type' | 'amount_cents' | 'charged_on' | 'category_id' | 'description' | 'recurring_rule_id' | 'installment_group_id' | 'credit_card_id'
>;

export type InsightInput = {
  today: string;
  profile: Pick<
    UserSettings,
    'monthly_income_cents' | 'monthly_budget_cents' | 'goals' | 'purchase_goal_name' | 'purchase_goal_cents'
  >;
  /** Lançamentos dos últimos meses até o fim do mês atual (pode incluir datas futuras do mês). */
  transactions: Movement[];
  /** Gastos cobrados DEPOIS deste mês (parcelas, cartão). A regra de dívidas olha só as parcelas. */
  futureInstallments: Pick<Transaction, 'amount_cents' | 'charged_on' | 'installment_group_id'>[];
  categories: Pick<Category, 'id' | 'name' | 'budget_group'>[];
  rules: Pick<
    RecurringRule,
    'id' | 'type' | 'amount_cents' | 'description' | 'day_of_month' | 'business_day' | 'credit_card_id' | 'starts_on' | 'ends_on' | 'generated_through'
  >[];
  /** Cartões (para saber quando cada conta fixa no cartão é cobrada). */
  cards?: Pick<CreditCard, 'id' | 'closing_day' | 'due_day'>[];
};

// ---------------------------------------------------------------------------
// Números de apoio (calculados uma vez e usados pelas regras)
// ---------------------------------------------------------------------------

const sumExpenses = (items: Movement[]) =>
  items.reduce((sum, item) => (item.type === 'expense' ? sum + item.amount_cents : sum), 0);

function context(input: InsightInput) {
  const { today, transactions } = input;
  const start = monthStart(today);
  const end = monthEnd(today);
  const monthItems = transactions.filter((t) => t.charged_on >= start && t.charged_on <= end);
  const spentSoFar = sumExpenses(monthItems.filter((t) => t.charged_on <= today));
  const upcomingCents = upcomingThisMonth(input.rules, monthItems, today, cardsById(input.cards)).reduce((sum, u) => sum + u.amountCents, 0);

  // Projeção do mês: o que é fixo (contas fixas e parcelas) conta inteiro;
  // o variável (dia a dia) é projetado pelo ritmo atual.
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

  // Renda: a soma dos recebimentos cadastrados (se houver); senão, o valor do perfil.
  const activeIncomeRules = input.rules.filter((r) => r.type === 'income' && (!r.ends_on || r.ends_on >= today));
  const incomeFromRules = activeIncomeRules.reduce((sum, r) => sum + r.amount_cents, 0);

  return {
    monthItems, spentSoFar, upcomingCents, projection, elapsed, daysInMonth, previousMonths, average, avgExpense, byGroup,
    activeIncomeRules,
    income: incomeFromRules > 0 ? incomeFromRules : input.profile.monthly_income_cents,
    budget: input.profile.monthly_budget_cents,
    goals: new Set<GoalId>(input.profile.goals),
    monthName: formatMonthName(today).toLowerCase(),
  };
}

type Ctx = ReturnType<typeof context>;
type Rule = (input: InsightInput, ctx: Ctx) => Insight | Insight[] | null;

// ---------------------------------------------------------------------------
// Regras
// ---------------------------------------------------------------------------

/** Orçamento estourado, ou vai estourar com o que ainda vence. */
const budgetOver: Rule = (_, c) => {
  if (!c.budget) return null;
  if (c.spentSoFar > c.budget) {
    return { id: 'budget-over', kind: 'alert', priority: 100, title: 'Orçamento estourado',
      body: `Você já passou ${brl(c.spentSoFar - c.budget)} do limite de ${brl(c.budget)} em ${c.monthName}. Até o fim do mês, segure os gastos que não são essenciais.` };
  }
  if (c.spentSoFar + c.upcomingCents > c.budget) {
    return { id: 'budget-over', kind: 'alert', priority: 98, title: 'As contas a vencer vão estourar o orçamento',
      body: `Somando o que já gastou (${brl(c.spentSoFar)}) e o que ainda vence este mês (${brl(c.upcomingCents)}), você passa ${brl(c.spentSoFar + c.upcomingCents - c.budget)} do limite.` };
  }
  return null;
};

/** No ritmo atual, o mês fecha acima do limite. */
const budgetPace: Rule = (input, c) => {
  if (!c.budget || c.elapsed < 5 || c.spentSoFar + c.upcomingCents > c.budget) return null;
  if (c.projection <= c.budget * 1.05) return null;
  const perDay = Math.max(c.budget - c.spentSoFar - c.upcomingCents, 0) / daysLeftInMonth(input.today);
  return { id: 'budget-pace', kind: 'alert', priority: 90, title: `No ritmo atual, ${c.monthName} fecha em ${brl(c.projection)}`,
    body: `São ${brl(c.projection - c.budget)} acima do seu limite de ${brl(c.budget)}. Para fechar no azul, dá para gastar até ${brl(perDay)} por dia até o fim do mês.` };
};

/** Gastando mais do que ganha. */
const spendingOverIncome: Rule = (_, c) => {
  const reference = c.avgExpense ?? (c.elapsed >= 10 ? c.projection : null);
  if (!c.income || !reference || reference <= c.income) return null;
  return { id: 'over-income', kind: 'alert', priority: 95, title: 'Você está gastando mais do que ganha',
    body: `Seus gastos estão em ${brl(reference)} por mês e sua renda é ${brl(c.income)}. A diferença, ${brl(reference - c.income)}, sai das economias ou vira dívida.` };
};

/** Categoria que já passou da média dos últimos meses. */
const categorySpike: Rule = (input, c) => {
  if (!c.previousMonths.length) return null;
  const monthSoFar = c.monthItems.filter((t) => t.charged_on <= input.today);
  return input.categories
    .map((category) => {
      const inCategory = (items: Movement[]) => sumExpenses(items.filter((t) => t.category_id === category.id));
      const now = inCategory(monthSoFar);
      const avg = c.average(inCategory) ?? 0;
      return { category, now, avg };
    })
    .filter(({ now, avg }) => avg > 0 && now > avg * 1.3 && now - avg >= 5000)
    .sort((a, b) => b.now - b.avg - (a.now - a.avg))
    .slice(0, 2)
    .map(({ category, now, avg }) => ({
      id: `spike-${category.id}`, kind: 'alert' as const, priority: 70,
      title: `${category.name} já passou da sua média`,
      body: `Este mês: ${brl(now)}. Sua média nos últimos meses: ${brl(avg)} (${formatPercent((now - avg) / avg)} a mais).`,
    }));
};

/** Meta de compra: em quanto tempo dá para juntar. */
const purchaseGoal: Rule = (input, c) => {
  const { purchase_goal_name: name, purchase_goal_cents: cost } = input.profile;
  if (!c.goals.has('buy_something') || !name) return null;
  if (!cost) {
    return { id: 'purchase-goal', kind: 'tip', priority: 40, title: `Quanto custa ${name}?`,
      body: 'Coloque o valor no seu perfil (Ajustes > Editar perfil) para o app calcular em quanto tempo você chega lá.' };
  }
  const spending = c.avgExpense ?? c.budget;
  if (!c.income || !spending) return null;
  const margin = c.income - spending;
  if (margin <= 0) {
    return { id: 'purchase-goal', kind: 'alert', priority: 65, title: `Hoje não sobra para ${name}`,
      body: `Seus gastos já usam toda a renda. Para começar a juntar os ${brl(cost)}, o primeiro passo é cortar algo do mês.` };
  }
  const months = Math.ceil(cost / margin);
  const extra = Math.round(c.income * 0.1);
  const faster = Math.ceil(cost / (margin + extra));
  return { id: 'purchase-goal', kind: 'tip', priority: 60, title: `${name}: cerca de ${months} ${months === 1 ? 'mês' : 'meses'}`,
    body: `Guardando o que sobra todo mês (${brl(margin)}), você junta os ${brl(cost)} em cerca de ${months} ${months === 1 ? 'mês' : 'meses'}.` +
      (faster < months ? ` Se cortar mais ${brl(extra)} por mês, cai para ${faster}.` : '') };
};

/** Reserva de emergência: quanto e em quanto tempo. */
const emergencyFund: Rule = (_, c) => {
  if (!c.goals.has('emergency_fund') || !c.income) return null;
  const essential = c.average((items) => c.byGroup(items, 'essential')) || (c.avgExpense ? Math.round(c.avgExpense * 0.6) : Math.round(c.income * 0.5));
  const target = essential * 6;
  const monthly = Math.round(c.income * 0.1);
  const months = Math.ceil(target / monthly);
  return { id: 'emergency-fund', kind: 'tip', priority: 55, title: `Sua reserva ideal: ${brl(target)}`,
    body: `São 6 meses dos seus gastos essenciais (${brl(essential)} por mês). Separando 10% da renda (${brl(monthly)}) todo mês, você chega lá em cerca de ${months} meses. Guarde num lugar seguro e que dê para sacar a qualquer hora.` };
};

/** Peso das contas fixas. */
const fixedCosts: Rule = (input, c) => {
  const active = input.rules.filter((r) => r.type === 'expense' && (!r.ends_on || r.ends_on >= input.today));
  if (!active.length) return null;
  const total = active.reduce((sum, r) => sum + r.amount_cents, 0);
  const share = c.income ? total / c.income : null;
  const heavy = share !== null && share > 0.5;
  return { id: 'fixed-costs', kind: heavy ? 'alert' : 'tip', priority: heavy ? 75 : c.goals.has('save_monthly') ? 58 : 45,
    title: `Suas contas fixas: ${brl(total)} por mês`,
    body: (share !== null ? `Isso é ${formatPercent(share)} da sua renda e ${brl(total * 12)} por ano. ` : `São ${brl(total * 12)} por ano. `) +
      (heavy ? 'Mais da metade da renda já sai comprometida: renegociar uma delas libera o mês inteiro.' : 'Revise uma vez por ano: assinatura esquecida é dinheiro indo embora sozinho.') };
};

/** Ainda não cadastrou contas fixas. */
const noFixedCosts: Rule = (input) => {
  if (input.rules.some((r) => r.type === 'expense') || !input.transactions.length) return null;
  return { id: 'no-fixed', kind: 'tip', priority: 44, title: 'Cadastre suas contas fixas',
    body: 'Aluguel, luz, internet, assinaturas: ao registrar, escolha "Todo mês". Assim o app lança sozinho e o reservatório já desconta o que vai vencer.' };
};

/** Parcelas que ainda vão cair nos próximos meses. */
const futureInstallments: Rule = (input, c) => {
  const items = input.futureInstallments.filter((i) => i.installment_group_id);
  if (!items.length) return null;
  const total = items.reduce((sum, i) => sum + i.amount_cents, 0);
  const last = items.reduce((max, i) => (i.charged_on > max ? i.charged_on : max), items[0].charged_on);
  const until = `${formatMonthName(last).toLowerCase()} de ${last.slice(0, 4)}`;
  if (c.goals.has('get_out_of_debt')) {
    return { id: 'installments', kind: 'alert', priority: 80, title: `Você tem ${brl(total)} em parcelas pela frente`,
      body: `Elas vão até ${until}. Enquanto o objetivo é sair das dívidas, evite novas compras parceladas: cada uma prende um pedaço da renda dos próximos meses.` };
  }
  return { id: 'installments', kind: 'tip', priority: 35, title: `${brl(total)} em parcelas até ${until}`,
    body: 'Lembre disso antes de parcelar algo novo: parcela pequena somada vira um gasto fixo grande.' };
};

/** Regra 50/30/20: essenciais e estilo de vida em relação à renda. */
const fiftyThirtyTwenty: Rule = (input, c) => {
  if (!c.income || !(c.goals.has('control') || c.goals.has('save_monthly'))) return null;
  const essential = c.average((items) => c.byGroup(items, 'essential'));
  const lifestyle = c.average((items) => c.byGroup(items, 'lifestyle'));
  const out: Insight[] = [];
  if (essential !== null && essential / c.income > 0.55) {
    out.push({ id: '503020-essential', kind: 'tip', priority: 52, title: `Os essenciais estão em ${formatPercent(essential / c.income)} da renda`,
      body: 'O ideal fica perto de 50%. Moradia, mercado e transporte costumam ter espaço para renegociar ou trocar por opções mais em conta.' });
  }
  if (lifestyle !== null && lifestyle / c.income > 0.35) {
    out.push({ id: '503020-lifestyle', kind: 'tip', priority: 50, title: `Estilo de vida está em ${formatPercent(lifestyle / c.income)} da renda`,
      body: 'O ideal fica perto de 30%. Restaurantes, compras e lazer são os cortes mais fáceis, e cada real que sai daí vai para os seus objetivos.' });
  }
  return out;
};

/** Está indo bem: reforço positivo com sugestão de destino para a sobra. */
const onTrack: Rule = (input, c) => {
  if (!c.budget || c.elapsed < 7 || c.projection > c.budget * 0.9) return null;
  const leftover = c.budget - c.projection;
  const destination = c.goals.has('buy_something') && input.profile.purchase_goal_name
    ? ` Que tal mandar essa sobra para ${input.profile.purchase_goal_name}?`
    : c.goals.has('emergency_fund') ? ' Que tal mandar essa sobra para a reserva de emergência?' : '';
  return { id: 'on-track', kind: 'win', priority: 30, title: 'Você está no ritmo certo',
    body: `No ritmo atual, sobram cerca de ${brl(leftover)} do orçamento no fim do mês.${destination}` };
};

/** Quer começar a investir: orientação educativa. */
const startInvesting: Rule = (_, c) => {
  if (!c.goals.has('start_investing')) return null;
  return { id: 'investing', kind: 'tip', priority: 25, title: 'Antes de investir: reserva primeiro',
    body: 'Investir com tranquilidade começa com a reserva de emergência pronta. Depois, prefira opções de baixo risco e que dê para resgatar a qualquer momento. Isto é educação financeira, não recomendação de investimento.' };
};

/** Organizar a casa. */
const organizeHome: Rule = (_, c) => {
  if (!c.goals.has('organize_home')) return null;
  return { id: 'organize-home', kind: 'tip', priority: 28, title: 'Separe as contas da casa em categorias',
    body: 'Aluguel em Moradia, mercado em Mercado, luz e internet como contas fixas. No fim do mês, o gráfico "Para onde foi" mostra exatamente onde dá para cortar.' };
};

/** Próximo recebimento: quantos dias faltam e quanto dá para gastar por dia até lá. */
const nextIncome: Rule = (input, c) => {
  const next = c.activeIncomeRules
    .flatMap((rule) =>
      [monthStart(input.today), monthStart(input.today, 1)]
        .map((month) => occurrenceIn(rule, month))
        .filter((date) => date > input.today && date >= rule.starts_on && (!rule.ends_on || date <= rule.ends_on))
        .map((date) => ({ rule, date })),
    )
    .sort((a, b) => (a.date < b.date ? -1 : 1))[0];
  if (!next) return null;
  const days = Math.round((parseISODate(next.date).getTime() - parseISODate(input.today).getTime()) / 86_400_000);
  const when = days === 1 ? `Amanhã cai ${next.rule.description}` : `Faltam ${days} dias para ${next.rule.description}`;
  let body = `${brl(next.rule.amount_cents)} em ${formatShortDate(next.date)}.`;
  // Quanto dá para gastar por dia até lá, sem estourar o orçamento (só se o recebimento for neste mês).
  if (c.budget && next.date <= monthEnd(input.today)) {
    const left = Math.max(c.budget - c.spentSoFar - c.upcomingCents, 0);
    body += ` Até lá, dá para gastar cerca de ${brl(left / Math.max(days, 1))} por dia sem passar do orçamento.`;
  }
  return { id: 'next-income', kind: 'tip', priority: days <= 5 ? 62 : 40, title: when, body };
};

/** Começando agora: ainda sem lançamentos no mês. */
const gettingStarted: Rule = (input, c) => {
  if (c.monthItems.some((t) => t.charged_on <= input.today)) return null;
  return { id: 'getting-started', kind: 'tip', priority: 85, title: 'Comece registrando por uma semana',
    body: 'Anote tudo, até o cafezinho: é só tocar no + amarelo. Com alguns dias de registro, as dicas passam a falar dos seus hábitos.' };
};

const RULES: Rule[] = [
  budgetOver, budgetPace, spendingOverIncome, categorySpike, purchaseGoal, emergencyFund,
  fixedCosts, noFixedCosts, futureInstallments, fiftyThirtyTwenty, onTrack, startInvesting, organizeHome, gettingStarted,
  nextIncome,
];

/** Roda todas as regras e devolve as dicas da mais importante para a menos importante. */
export function buildInsights(input: InsightInput): Insight[] {
  const ctx = context(input);
  const insights = RULES.flatMap((rule) => {
    const result = rule(input, ctx);
    return result === null ? [] : Array.isArray(result) ? result : [result];
  });
  return insights.sort((a, b) => b.priority - a.priority);
}

