/**
 * Regras de ORÇAMENTO: o mês, as categorias, as contas fixas e a renda.
 * Etapa 1 (fechar o mês no azul) mora quase toda aqui.
 */
import { categoryLimitProgress } from '@/features/budget/category-limits';
import { occurrenceIn } from '@/features/finance/cards';
import { daysLeftInMonth, formatShortDate, monthEnd, monthStart, parseISODate } from '@/lib/dates';
import { formatBRLWhole as brl, formatPercent } from '@/lib/money';
import { sumExpenses, type Rule } from '../context';
import { SOURCES } from '../references';
import { spendingAboveIncome } from '../stage';
import type { Insight, Movement } from '../types';

const WHY_SURPLUS =
  'O Banco Central recomenda um orçamento "superavitário": entrar mais do que sai. É a sobra do mês que vira reserva, paga dívidas e realiza objetivos. Sem ela, qualquer imprevisto vira dívida.';

/** Orçamento estourado, ou vai estourar com o que ainda vence. */
export const budgetOver: Rule = (_, c) => {
  if (!c.budget) return null;
  const base = { id: 'budget-over', kind: 'alert' as const, why: WHY_SURPLUS, source: SOURCES.bcbCaderno };
  if (c.spentSoFar > c.budget) {
    return { ...base, priority: 100, title: 'Orçamento estourado',
      body: `Você já passou ${brl(c.spentSoFar - c.budget)} do limite de ${brl(c.budget)} em ${c.monthName}. Até o fim do mês, segure os gastos que não são essenciais.` };
  }
  if (c.spentSoFar + c.upcomingCents > c.budget) {
    return { ...base, priority: 98, title: 'As contas a vencer vão estourar o orçamento',
      body: `Somando o que já gastou (${brl(c.spentSoFar)}) e o que ainda vence este mês (${brl(c.upcomingCents)}), você passa ${brl(c.spentSoFar + c.upcomingCents - c.budget)} do limite.` };
  }
  return null;
};

/** No ritmo atual, o mês fecha acima do limite. */
export const budgetPace: Rule = (input, c) => {
  if (!c.budget || c.elapsed < 5 || c.spentSoFar + c.upcomingCents > c.budget) return null;
  if (c.projection <= c.budget * 1.05) return null;
  const perDay = Math.max(c.budget - c.spentSoFar - c.upcomingCents, 0) / daysLeftInMonth(input.today);
  return { id: 'budget-pace', kind: 'alert', priority: 90, title: `No ritmo atual, ${c.monthName} fecha em ${brl(c.projection)}`,
    body: `São ${brl(c.projection - c.budget)} acima do seu limite de ${brl(c.budget)}. Para fechar no azul, dá para gastar até ${brl(perDay)} por dia até o fim do mês.`,
    why: 'A projeção soma o que é fixo (contas e parcelas) com o gasto do dia a dia no ritmo atual. Corrigir no meio do mês é bem mais fácil do que descobrir o rombo no fim.' };
};

/** Gastando mais do que ganha. */
export const spendingOverIncome: Rule = (_, c) => {
  const over = spendingAboveIncome(c);
  if (!over || !c.income) return null;
  return { id: 'over-income', kind: 'alert', priority: 95, title: 'Você está gastando mais do que ganha',
    body: `Seus gastos estão em ${brl(over.reference)} por mês e sua renda é ${brl(c.income)}. A diferença, ${brl(over.reference - c.income)}, sai das economias ou vira dívida.`,
    why: `${WHY_SURPLUS} O primeiro passo é achar de onde cortar essa diferença: comece pelas categorias que mais cresceram.`,
    source: SOURCES.bcbCaderno };
};

/**
 * Limites por categoria: estourou, ou está perto (80%+ ou no ritmo de passar).
 * Mostra no máximo 2, das mais apertadas.
 */
export const categoryLimits: Rule = (input, c) => {
  const daysLeft = daysLeftInMonth(input.today);
  const action = { label: 'Ver limites', href: '/orcamento' };
  const why =
    'Um limite por categoria quebra o orçamento em pedaços fáceis de acompanhar: em vez de descobrir no fim do mês que estourou, você vê qual parte está apertando e ajusta a tempo.';
  return categoryLimitProgress(c.monthItems, input.categories, input.today)
    .filter((p) => p.status !== 'ok')
    .slice(0, 2)
    .map((p): Insight => {
      if (p.status === 'estourou') {
        return { id: `limit-${p.id}`, kind: 'alert', priority: 92, action, why,
          title: `${p.name} passou do limite`,
          body: `${brl(p.spentCents)} de ${brl(p.limitCents)} em ${c.monthName} (${brl(p.spentCents - p.limitCents)} acima). Até o fim do mês, segure o que dá nessa categoria.` };
      }
      const perDay = Math.floor(p.remainingCents / daysLeft);
      return { id: `limit-${p.id}`, kind: 'alert', priority: 76, action, why,
        title: p.ratio >= 0.8 ? `${p.name}: ${formatPercent(p.ratio)} do limite usado` : `${p.name} vai passar do limite no ritmo atual`,
        body: p.ratio >= 0.8
          ? `Restam ${brl(p.remainingCents)} de ${brl(p.limitCents)} para ${daysLeft} ${daysLeft === 1 ? 'dia' : 'dias'}: cerca de ${brl(perDay)} por dia.`
          : `Já foram ${brl(p.spentCents)} de ${brl(p.limitCents)}. Nesse ritmo, o mês fecha em ${brl(p.projectedCents)}. Para caber, dá até ${brl(perDay)} por dia.` };
    });
};

/** Categoria que já passou da média dos últimos meses (as que têm limite ficam com a regra de limites). */
export const categorySpike: Rule = (input, c) => {
  if (!c.previousMonths.length) return null;
  const monthSoFar = c.monthItems.filter((t) => t.charged_on <= input.today);
  return input.categories
    .filter((category) => !category.monthly_limit_cents)
    .map((category) => {
      const inCategory = (items: Movement[]) => sumExpenses(items.filter((t) => t.category_id === category.id));
      return { category, now: inCategory(monthSoFar), avg: c.average(inCategory) ?? 0 };
    })
    .filter(({ now, avg }) => avg > 0 && now > avg * 1.3 && now - avg >= 5000)
    .sort((a, b) => b.now - b.avg - (a.now - a.avg))
    .slice(0, 2)
    .map(({ category, now, avg }) => ({
      id: `spike-${category.id}`, kind: 'alert' as const, priority: 70,
      title: `${category.name} já passou da sua média`,
      body: `Este mês: ${brl(now)}. Sua média nos últimos meses: ${brl(avg)} (${formatPercent((now - avg) / avg)} a mais).`,
      why: 'Comparar com a sua própria média é mais justo do que com regras genéricas: mostra o que mudou no SEU mês.',
    }));
};

/** Meta de compra do perfil: em quanto tempo dá para juntar. */
export const purchaseGoal: Rule = (input, c) => {
  const { purchase_goal_name: name, purchase_goal_cents: cost } = input.profile;
  if (!c.goals.has('buy_something') || !name) return null;
  // Se já existe uma caixinha com meta para isso, a regra de metas das caixinhas cuida.
  if (c.investments.some((i) => i.target_cents && i.name.toLowerCase().includes(name.toLowerCase()))) return null;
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
      (faster < months ? ` Se cortar mais ${brl(extra)} por mês, cai para ${faster}.` : ''),
    why: 'Juntar antes de comprar evita os juros do parcelamento e dá poder de negociar desconto à vista. Uma caixinha com meta e prazo deixa o progresso visível.',
    action: { label: 'Criar caixinha', href: '/investimento-editar' } };
};

/** Peso das contas fixas. */
export const fixedCosts: Rule = (input, c) => {
  if (!c.fixedMonthly) return null;
  const share = c.income ? c.fixedMonthly / c.income : null;
  const heavy = share !== null && share > 0.5;
  return { id: 'fixed-costs', kind: heavy ? 'alert' : 'tip', priority: heavy ? 75 : c.goals.has('save_monthly') ? 58 : 45,
    title: `Suas contas fixas: ${brl(c.fixedMonthly)} por mês`,
    body: (share !== null ? `Isso é ${formatPercent(share)} da sua renda e ${brl(c.fixedMonthly * 12)} por ano. ` : `São ${brl(c.fixedMonthly * 12)} por ano. `) +
      (heavy ? 'Mais da metade da renda já sai comprometida: renegociar uma delas libera o mês inteiro.' : 'Revise uma vez por ano: assinatura esquecida é dinheiro indo embora sozinho.'),
    why: 'Pela regra 50/30/20, as necessidades (moradia, contas, mercado) deveriam ficar perto de 50% da renda. Conta fixa é o corte que rende todo mês sem esforço novo.',
    source: SOURCES.warren };
};

/** Ainda não cadastrou contas fixas. */
export const noFixedCosts: Rule = (input) => {
  if (input.rules.some((r) => r.type === 'expense') || !input.transactions.length) return null;
  return { id: 'no-fixed', kind: 'tip', priority: 44, title: 'Cadastre suas contas fixas',
    body: 'Aluguel, luz, internet, assinaturas: ao registrar, escolha "Todo mês". Assim o app lança sozinho e o reservatório já desconta o que vai vencer.',
    action: { label: 'Ver contas fixas', href: '/contas-fixas' } };
};

/** Regra 50/30/20: essenciais e estilo de vida em relação à renda. */
export const fiftyThirtyTwenty: Rule = (input, c) => {
  if (!c.income || !(c.goals.has('control') || c.goals.has('save_monthly'))) return null;
  const essential = c.average((items) => c.byGroup(items, 'essential'));
  const lifestyle = c.average((items) => c.byGroup(items, 'lifestyle'));
  const why = 'A regra 50/30/20 divide a renda em ~50% para necessidades, ~30% para desejos e ~20% para guardar ou quitar dívidas. É um ponto de partida: renda muito baixa ou muito alta pede outras proporções.';
  const out: Insight[] = [];
  if (essential !== null && essential / c.income > 0.55) {
    out.push({ id: '503020-essential', kind: 'tip', priority: 52, title: `Os essenciais estão em ${formatPercent(essential / c.income)} da renda`,
      body: 'O ideal fica perto de 50%. Moradia, mercado e transporte costumam ter espaço para renegociar ou trocar por opções mais em conta.', why, source: SOURCES.warren });
  }
  if (lifestyle !== null && lifestyle / c.income > 0.35) {
    out.push({ id: '503020-lifestyle', kind: 'tip', priority: 50, title: `Estilo de vida está em ${formatPercent(lifestyle / c.income)} da renda`,
      body: 'O ideal fica perto de 30%. Restaurantes, compras e lazer são os cortes mais fáceis, e cada real que sai daí vai para os seus objetivos.', why, source: SOURCES.warren });
  }
  return out;
};

/** Está indo bem: reforço positivo com destino para a sobra. */
export const onTrack: Rule = (input, c) => {
  if (!c.budget || c.elapsed < 7 || c.projection > c.budget * 0.9) return null;
  const leftover = c.budget - c.projection;
  const reserveBox = c.investments.find((i) => /reserva|emerg/i.test(i.name));
  const destination =
    c.reserveMonths !== null && c.reserveMonths < 6
      ? ` Que tal mandar essa sobra para ${reserveBox ? `a caixinha "${reserveBox.name}"` : 'a reserva de emergência'}?`
      : c.goals.has('buy_something') && input.profile.purchase_goal_name
        ? ` Que tal mandar essa sobra para ${input.profile.purchase_goal_name}?`
        : ' Que tal mandar essa sobra para uma caixinha?';
  return { id: 'on-track', kind: 'win', priority: 30, title: 'Você está no ritmo certo',
    body: `No ritmo atual, sobram cerca de ${brl(leftover)} do orçamento no fim do mês.${destination}`,
    why: 'Sobra que fica na conta corrente costuma "sumir" no mês seguinte. Dar um destino a ela é o que transforma um mês bom em patrimônio.' };
};

/** Organizar a casa. */
export const organizeHome: Rule = (_, c) => {
  if (!c.goals.has('organize_home')) return null;
  return { id: 'organize-home', kind: 'tip', priority: 28, title: 'Separe as contas da casa em categorias',
    body: 'Aluguel em Moradia, mercado em Mercado, luz e internet como contas fixas. No fim do mês, o gráfico "Para onde foi" mostra exatamente onde dá para cortar.' };
};

/** Próximo recebimento: quantos dias faltam e quanto dá para gastar por dia até lá. */
export const nextIncome: Rule = (input, c) => {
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
  if (c.budget && next.date <= monthEnd(input.today)) {
    const left = Math.max(c.budget - c.spentSoFar - c.upcomingCents, 0);
    body += ` Até lá, dá para gastar cerca de ${brl(left / Math.max(days, 1))} por dia sem passar do orçamento.`;
  }
  return { id: 'next-income', kind: 'tip', priority: days <= 5 ? 62 : 40, title: when, body };
};

/** Começando agora: ainda sem lançamentos no mês. */
export const gettingStarted: Rule = (input, c) => {
  if (c.monthItems.some((t) => t.charged_on <= input.today)) return null;
  return { id: 'getting-started', kind: 'tip', priority: 85, title: 'Comece registrando por uma semana',
    body: 'Anote tudo, até o cafezinho: é só tocar no + amarelo. Com alguns dias de registro, as dicas passam a falar dos seus hábitos.',
    why: 'Não dá para melhorar o que não se mede. O Banco Central sugere anotar todos os gastos por um período para descobrir para onde o dinheiro vai.',
    source: SOURCES.bcbCaderno };
};
