/**
 * Regras de PATRIMÔNIO: reserva de emergência, quanto a pessoa guarda, metas das caixinhas,
 * onde o dinheiro está (poupança × Selic, risco, FGC) e se ele está crescendo.
 * Etapas 3, 4 e 5.
 */
import { goalProgress, signedAmount } from '@/features/investments/summary';
import { addDays, formatMonthYearShort, monthEnd, monthStart } from '@/lib/dates';
import { formatBRLWhole as brl, formatPercent } from '@/lib/money';
import type { Rule, RuleCtx } from '../context';
import { MARKET, PLANNING, SOURCES, pct } from '../references';
import { spendingAboveIncome, STAGE_TITLES } from '../stage';
import type { Insight } from '../types';

/** '1,5 mês' / '4 meses' */
function monthsLabel(months: number): string {
  const rounded = Math.round(months * 10) / 10;
  const text = rounded.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return `${text} ${rounded < 2 ? 'mês' : 'meses'}`;
}

/** Quanto dá para guardar por mês: o que já guarda, ou 10% da renda para começar. */
function monthlySavingSuggestion(c: RuleCtx): number | null {
  if (c.savedAvg && c.savedAvg > 0) return c.savedAvg;
  return c.income ? Math.round(c.income * 0.1) : null;
}

const CREATE_RESERVE = { label: 'Criar a caixinha', href: '/investimento-editar' };

// ---------------------------------------------------------------------------
// Etapa 3: reserva de emergência
// ---------------------------------------------------------------------------

/** Reserva de emergência: quanto é o ideal, quanto já tem e quanto falta. */
export const emergencyReserve: Rule = (_, c) => {
  if (!c.essentialMonthly) return null;
  const essential = c.essentialMonthly;
  const min = essential * PLANNING.reserveMinMonths;
  const ideal = essential * PLANNING.reserveIdealMonths;
  const months = c.reserveMonths ?? 0;
  const urgent = c.stage.step === 3;
  const why =
    'A reserva é para emergência de verdade: saúde, carro, perda de renda. A referência são 3 a 6 meses dos gastos ESSENCIAIS ' +
    `(${brl(essential)} por mês${c.essentialIsEstimate ? ', estimado' : ''}); para renda instável (autônomo, comissão), 6 a 12. ` +
    'O Banco Central recomenda guardar em aplicação de alta liquidez e baixo risco, como títulos públicos atrelados à Selic ' +
    '(o Tesouro Reserva dá para resgatar a qualquer hora) ou renda fixa com liquidez diária coberta pelo FGC.';
  const suggestion = monthlySavingSuggestion(c);
  const plan = (missing: number) =>
    suggestion ? ` Guardando ${brl(suggestion)} por mês, você chega lá em cerca de ${Math.ceil(missing / suggestion)} meses.` : '';

  if (c.reserveCents <= 0) {
    return {
      id: 'emergency-fund', kind: 'tip', priority: urgent ? 78 : 50, title: `Sua reserva ideal: ${brl(ideal)}`,
      body: `São ${PLANNING.reserveIdealMonths} meses dos seus gastos essenciais (${brl(essential)} por mês). Comece pelo mínimo de ${brl(min)} (${PLANNING.reserveMinMonths} meses).${plan(min)} Crie uma caixinha chamada "Reserva de emergência" para acompanhar.`,
      why, source: SOURCES.bcbCaderno, action: CREATE_RESERVE,
    };
  }

  const where = c.reserveIsNamed ? 'na sua reserva' : 'somando poupança e caixinhas sem prazo (crie uma caixinha "Reserva de emergência" para o cálculo ficar exato)';
  if (months < PLANNING.reserveIdealMonths) {
    const target = months < PLANNING.reserveMinMonths ? min : ideal;
    return {
      id: 'emergency-fund', kind: 'tip', priority: urgent ? 78 : 52,
      title: `Sua reserva cobre ${monthsLabel(months)}`,
      body: `Você tem ${brl(c.reserveCents)} ${where}. Faltam ${brl(target - c.reserveCents)} para ${months < PLANNING.reserveMinMonths ? `o mínimo de ${PLANNING.reserveMinMonths}` : `os ${PLANNING.reserveIdealMonths}`} meses (${brl(target)}).${plan(target - c.reserveCents)}`,
      why, source: SOURCES.bcbCaderno,
      action: c.reserveIsNamed ? undefined : CREATE_RESERVE,
    };
  }

  return {
    id: 'emergency-fund', kind: 'win', priority: 38, title: `Reserva completa: ${monthsLabel(months)}`,
    body: `${brl(c.reserveCents)} guardados cobrem mais de ${PLANNING.reserveIdealMonths} meses dos seus gastos essenciais. Sua base está protegida: a sobra pode ir para objetivos e investimentos de prazo mais longo.`,
    why, source: SOURCES.cfpb,
  };
};

/** Renda variável/cripto pesando muito antes de ter reserva. */
export const riskBeforeReserve: Rule = (_, c) => {
  if (!c.totalInvested || c.riskyCents / c.totalInvested <= 0.5) return null;
  if (c.reserveMonths !== null && c.reserveMonths >= PLANNING.reserveMinMonths) return null;
  return {
    id: 'risk-before-reserve', kind: 'alert', priority: 74,
    title: `${formatPercent(c.riskyCents / c.totalInvested)} do que você guardou está em ações ou cripto`,
    body: 'E a reserva de emergência ainda não cobre 3 meses. Se um imprevisto aparecer numa queda do mercado, você teria que vender no prejuízo.',
    why: 'Ações, FIIs e cripto oscilam e podem cair bastante em pouco tempo. Por isso a ordem recomendada é: reserva em aplicação segura e de resgate imediato primeiro, renda variável depois, com dinheiro que não vai precisar tão cedo.',
    source: SOURCES.bcbCaderno,
  };
};

// ---------------------------------------------------------------------------
// Hábito de guardar
// ---------------------------------------------------------------------------

/** Taxa de poupança: quanto da renda vira patrimônio por mês. */
export const savingsRate: Rule = (_, c) => {
  if (!c.income || c.savedAvg === null) return null;
  const rate = c.savedAvg / c.income;
  const why = 'Pela regra 50/30/20, cerca de 20% da renda deveria ir para guardar ou quitar dívidas. A taxa de poupança é o melhor termômetro de quanto o seu patrimônio cresce por esforço próprio (sem contar rendimento).';
  if (rate >= PLANNING.savingsRateGreat) {
    return { id: 'savings-rate', kind: 'win', priority: 36, title: `Você guarda ${formatPercent(rate)} da renda`,
      body: `Em média ${brl(c.savedAvg)} por mês nos últimos meses. Isso está acima dos 20% de referência: continue assim.`, why, source: SOURCES.warren };
  }
  if (rate < PLANNING.savingsRateLow && c.stage.step >= 3) {
    const target = Math.round(c.income * PLANNING.savingsRateLow);
    return { id: 'savings-rate', kind: 'tip', priority: 48, title: `Você tem guardado ${formatPercent(Math.max(rate, 0))} da renda`,
      body: `Em média ${brl(Math.max(c.savedAvg, 0))} por mês. Um primeiro degrau é 10% (${brl(target)}); a referência é 20% (${brl(c.income * 0.2)}).`, why, source: SOURCES.warren };
  }
  return null;
};

/** Pague-se primeiro: o salário caiu e nada foi guardado ainda. */
export const payYourselfFirst: Rule = (input, c) => {
  if (c.stage.step < 3 || c.incomeArrivedThisMonth <= 0 || c.savedThisMonth > 0 || !c.investments.length) return null;
  const amount = monthlySavingSuggestion(c);
  if (!amount) return null;
  return {
    id: 'pay-yourself-first', kind: 'tip', priority: 66, title: 'O dinheiro já entrou: guarde primeiro',
    body: `Entraram ${brl(c.incomeArrivedThisMonth)} este mês e nada foi para as caixinhas ainda. Separe ${brl(amount)} agora, antes dos gastos do dia a dia.`,
    why: 'O Banco Central sugere separar a poupança assim que o salário cai, de preferência com transferência automática. O que sobra "no fim do mês" costuma não sobrar.',
    source: SOURCES.bcbCaderno, action: { label: 'Abrir Investimentos', href: '/investimentos' },
  };
};

/** Resgatando patrimônio para cobrir gastos. */
export const eatingWealth: Rule = (_, c) => {
  if (c.withdrawnThisMonth <= 0) return null;
  const overspending = spendingAboveIncome(c) || (c.budget && c.spentSoFar > c.budget);
  if (!overspending) return null;
  return {
    id: 'eating-wealth', kind: 'alert', priority: 86, title: `Você resgatou ${brl(c.withdrawnThisMonth)} este mês`,
    body: 'E os gastos estão acima do que entra. Usar o que foi guardado para pagar o dia a dia faz o patrimônio encolher. Se foi uma emergência, é para isso que a reserva existe; se não, vale rever o orçamento.',
    why: 'A reserva serve para imprevistos de verdade. Quando ela vira complemento de renda todo mês, o problema está no orçamento, e resolver ali evita que ela acabe.',
    source: SOURCES.bcbCaderno,
  };
};

// ---------------------------------------------------------------------------
// Etapa 4: metas das caixinhas
// ---------------------------------------------------------------------------

/** Cada caixinha com meta e prazo: está no ritmo para chegar a tempo? */
export const goalPace: Rule = (input, c) => {
  const out: Insight[] = [];
  for (const inv of c.investments) {
    if (!inv.target_cents || !inv.target_date) continue;
    const balance = c.balanceOf(inv.id);
    const goal = goalProgress(inv, balance, input.today);
    if (!goal || goal.reached) continue;
    const deadline = formatMonthYearShort(inv.target_date);

    if (inv.target_date < input.today) {
      out.push({ id: `goal-${inv.id}`, kind: 'tip', priority: 50, title: `${inv.name}: o prazo (${deadline}) passou`,
        body: `Faltam ${brl(goal.remainingCents)} para a meta de ${brl(inv.target_cents)}. Vale escolher uma data nova e realista na caixinha.`,
        action: { label: 'Ver Investimentos', href: '/investimentos' } });
      continue;
    }

    // Ritmo real: o que entrou nesta caixinha nos meses completos desde que ela existe (até 3).
    const created = monthStart(inv.created_at.slice(0, 10));
    const months = [1, 2, 3].map((o) => monthStart(input.today, -o)).filter((m) => m >= created);
    const pace = months.length
      ? Math.round(
          c.movements
            .filter((m) => m.investment_id === inv.id && (m.type === 'deposit' || m.type === 'withdraw'))
            .filter((m) => m.occurred_on >= months[months.length - 1] && m.occurred_on <= monthEnd(months[0]))
            .reduce((sum, m) => sum + signedAmount(m), 0) / months.length,
        )
      : null;
    const why = 'Dividir a meta pelo número de meses até o prazo mostra o tamanho do esforço mensal. Comparar com o que você tem guardado de verdade diz se a data é realista.';

    if (pace !== null && goal.monthlyCents && pace >= goal.monthlyCents * 0.95) {
      out.push({ id: `goal-${inv.id}`, kind: 'win', priority: 34, title: `${inv.name} está no ritmo`,
        body: `Você tem guardado ${brl(pace)} por mês e precisa de ${brl(goal.monthlyCents)} para chegar em ${deadline}.`, why });
    } else if (goal.monthlyCents) {
      const projected = pace && pace > 0 ? addDays(input.today, Math.ceil(goal.remainingCents / pace) * 30) : null;
      out.push({ id: `goal-${inv.id}`, kind: 'tip', priority: 57,
        title: projected ? `${inv.name}: no ritmo atual, só em ${formatMonthYearShort(projected)}` : `${inv.name}: guarde ${brl(goal.monthlyCents)} por mês`,
        body: `Para chegar em ${deadline}, faltam ${brl(goal.remainingCents)}: são ${brl(goal.monthlyCents)} por mês` +
          (pace !== null ? ` (nos últimos meses: ${brl(Math.max(pace, 0))}).` : '.'),
        why });
    }
  }
  return out.sort((a, b) => b.priority - a.priority).slice(0, 3);
};

// ---------------------------------------------------------------------------
// Onde o dinheiro está
// ---------------------------------------------------------------------------

/** Poupança rendendo menos que a Selic. */
export const savingsVsSelic: Rule = (_, c) => {
  if (c.savingsAccountCents <= 0 || MARKET.selic <= MARKET.savingsAccountSelicThreshold) return null;
  const savingsYear = Math.round((c.savingsAccountCents * MARKET.savingsAccountYear) / 100);
  const selicNet = MARKET.selic * (1 - MARKET.maxFixedIncomeTax);
  const selicYear = Math.round((c.savingsAccountCents * selicNet) / 100);
  if (selicYear - savingsYear < 2000) return null; // diferença menor que R$ 20 por ano: não vale o alarde
  return {
    id: 'savings-vs-selic', kind: 'tip', priority: 46,
    title: `Na poupança, ${brl(c.savingsAccountCents)} rendem cerca de ${brl(savingsYear)} por ano`,
    body: `Com a Selic em ${pct(MARKET.selic)} (${MARKET.selicAsOf}), um título público atrelado à Selic renderia cerca de ${brl(selicYear)} no mesmo período, já descontando o imposto máximo: uns ${brl(selicYear - savingsYear)} a mais.`,
    why: `Com a Selic acima de ${pct(MARKET.savingsAccountSelicThreshold)}, a poupança rende 0,5% ao mês + TR (~${pct(MARKET.savingsAccountYear)} ao ano + TR) e é isenta de IR. ` +
      'Títulos atrelados à Selic rendem 100% dela, com IR de 22,5% a 15% sobre o rendimento conforme o prazo, e também têm resgate rápido. ' +
      'Isto é educação financeira, não recomendação de investimento: compare as condições antes de decidir.',
    source: SOURCES.copom,
  };
};

/** Aplicações sem atualização de valor há tempo: não dá para saber se vencem a inflação. */
export const staleValuation: Rule = (input, c) => {
  const limit = addDays(input.today, -60);
  const stale = c.investments.filter((inv) => {
    if (inv.kind === 'caixinha' || c.balanceOf(inv.id) <= 0) return false;
    const valued = c.movements.filter((m) => m.investment_id === inv.id && (m.type === 'adjust' || m.type === 'opening')).map((m) => m.occurred_on).sort();
    const last = valued[valued.length - 1] ?? inv.created_at.slice(0, 10);
    return last < limit;
  });
  if (!stale.length) return null;
  return {
    id: 'stale-valuation', kind: 'tip', priority: 32,
    title: stale.length === 1 ? `Atualize o valor de ${stale[0].name}` : `Atualize o valor de ${stale.length} aplicações`,
    body: `Faz mais de 2 meses sem atualizar${stale.length > 1 ? `: ${stale.map((s) => s.name).join(', ')}` : ''}. Abra o app do banco e use "Atualizar valor": assim o Heidrun mostra quanto rendeu de verdade.`,
    why: `A inflação (IPCA) foi de ${pct(MARKET.ipca12m)} em 12 meses (${MARKET.ipcaAsOf}). Dinheiro que rende menos que isso perde poder de compra, mesmo que o número na tela suba. Só dá para saber atualizando o valor.`,
    source: SOURCES.ipca, action: { label: 'Abrir Investimentos', href: '/investimentos' },
  };
};

/** Muito dinheiro em produtos cobertos pelo FGC: atenção ao limite por instituição. */
export const fgcConcentration: Rule = (_, c) => {
  if (c.fgcCoveredCents <= PLANNING.fgcLimitCents) return null;
  return {
    id: 'fgc', kind: 'tip', priority: 42, title: `${brl(c.fgcCoveredCents)} em poupança e CDB/LCI/LCA`,
    body: `O FGC garante até ${brl(PLANNING.fgcLimitCents)} por CPF em cada instituição. Se estiver tudo num banco só, o que passar disso fica sem garantia.`,
    why: 'O Fundo Garantidor de Créditos devolve até R$ 250 mil por CPF por instituição (com teto de R$ 1 milhão a cada 4 anos) se o banco quebrar. Tesouro Direto não entra nessa conta: é garantido pelo governo federal.',
    source: SOURCES.fgc,
  };
};

/** Patrimônio guardado crescendo. */
export const wealthGrowth: Rule = (_, c) => {
  if (c.totalInvested <= 0) return null;
  if (c.investedBefore <= 0) {
    return { id: 'wealth-growth', kind: 'win', priority: 33, title: `Você começou: ${brl(c.totalInvested)} guardados`,
      body: 'Todo patrimônio começa assim. O que importa agora é a constância: um pouco todo mês vale mais do que muito de vez em quando.' };
  }
  const growth = c.totalInvested - c.investedBefore;
  if (growth <= 0) return null;
  return { id: 'wealth-growth', kind: 'win', priority: 33, title: `Seu patrimônio guardado cresceu ${brl(growth)}`,
    body: `Nos últimos 3 meses, foi de ${brl(c.investedBefore)} para ${brl(c.totalInvested)} (${formatPercent(growth / c.investedBefore)}), somando o que você guardou e o que rendeu.` };
};

// ---------------------------------------------------------------------------
// Calendário e próximos passos
// ---------------------------------------------------------------------------

/** Despesas de começo de ano (não são imprevistos!). */
export const seasonalExpenses: Rule = (input) => {
  const month = Number(input.today.slice(5, 7));
  if (!input.transactions.length || ![11, 12, 1].includes(month)) return null;
  const why = 'O Banco Central lembra que muitos "imprevistos" são, na verdade, despesas sazonais esquecidas no planejamento: IPVA, IPTU, Imposto de Renda, material escolar. Separar antes evita usar a reserva ou o cartão para isso.';
  if (month === 1) {
    return { id: 'seasonal', kind: 'tip', priority: 50, title: 'IPVA e IPTU: veja o desconto à vista',
      body: 'Muitas prefeituras e estados dão desconto para pagamento em cota única. Se você separou o dinheiro, compare com o parcelamento antes de decidir.', why, source: SOURCES.bcbCaderno };
  }
  return { id: 'seasonal', kind: 'tip', priority: month === 11 ? 64 : 60, title: 'Janeiro traz IPVA, IPTU e material escolar',
    body: 'Some esses valores e separe numa caixinha agora. Se receber 13º salário, ele é a chance de cobrir essas contas e ainda reforçar a reserva.',
    why, source: SOURCES.bcbCaderno, action: { label: 'Criar caixinha', href: '/investimento-editar' } };
};

/** Investir: depende da etapa. */
export const investing: Rule = (_, c) => {
  const disclaimer = 'Isto é educação financeira. Indicar um produto específico para você é trabalho de um consultor registrado na CVM.';
  if (c.stage.step === 5) {
    return { id: 'investing', kind: 'tip', priority: 40, title: 'Hora de pensar no longo prazo',
      body: 'Com a base pronta, o próximo passo é diversificar: defina o prazo de cada objetivo e, para os mais longos, considere renda fixa de prazo maior (inclusive atrelada à inflação) e, se combinar com você, uma parte menor em renda variável.',
      why: `Diversificar reduz o risco de um único investimento ruim pesar demais. Prazo longo permite aceitar mais oscilação em troca de retorno maior. ${disclaimer}`,
      source: SOURCES.cvm };
  }
  if (!c.goals.has('start_investing')) return null;
  return { id: 'investing', kind: 'tip', priority: 25, title: 'Antes de investir: a base primeiro',
    body: `Você está na etapa ${c.stage.step} de 5 (${STAGE_TITLES[c.stage.step].toLowerCase()}). Investir em renda variável antes de ter a reserva obriga a vender na hora errada quando aparece um imprevisto.`,
    why: `A ordem recomendada é: mês no azul, sem dívidas caras, reserva de emergência, e só então investimentos de risco. ${disclaimer}`,
    source: SOURCES.bcbCaderno };
};
