/**
 * RESUMO PARA A IA: é exatamente isto (e nada mais) que sai do aparelho quando a pessoa
 * usa o assistente. Só números e rótulos; a tela de autorização mostra este JSON.
 *
 * VAI: renda, gastos por categoria, orçamento, faturas e parcelas (com o nome dos cartões),
 *      caixinhas/aplicações (nome, tipo, saldo, meta), a etapa, as dicas que o app já deu e
 *      os NOMES das categorias, contas e cartões (para a Heidi propor ações, ex.: "registrar gasto").
 * NÃO VAI: nome, e-mail, aniversário, descrição dos lançamentos, saldos ou números de contas bancárias.
 */
import { buildContext, sumExpenses } from '@/features/insights/context';
import type { TipsPlan } from '@/features/insights/engine';
import { MARKET } from '@/features/insights/references';
import type { InsightInput, Movement } from '@/features/insights/types';
import { GOALS } from '@/features/profile/goals';

/** Centavos -> reais (número, com 2 casas): a IA lê melhor "1234.5" do que "123450". */
const reais = (cents: number) => Math.round(cents) / 100;
const reaisOrNull = (cents: number | null | undefined) => (cents === null || cents === undefined ? null : reais(cents));

/** Nomes que a Heidi pode usar ao propor ações (ela escolhe um destes; o app confere). */
export type ActionNames = {
  categories: { name: string; type: 'income' | 'expense' }[];
  accounts: { name: string }[];
  cards: { name: string }[];
};

export function buildAiSummary(input: InsightInput, plan: TipsPlan, names?: ActionNames) {
  const c = buildContext(input);
  const today = input.today;
  const monthSoFar = c.monthItems.filter((t) => t.charged_on <= today);

  // Gastos do mês por categoria, com a média dos 3 meses anteriores (as 12 maiores).
  const byCategory = input.categories
    .map((category) => {
      const inCategory = (items: Movement[]) => sumExpenses(items.filter((t) => t.category_id === category.id));
      return {
        categoria: category.name,
        no_mes: inCategory(monthSoFar),
        media_3_meses: c.average(inCategory) ?? 0,
        limite_mensal: category.monthly_limit_cents ?? null,
      };
    })
    .filter((row) => row.no_mes > 0 || row.media_3_meses > 0 || row.limite_mensal)
    .sort((a, b) => b.no_mes - a.no_mes || b.media_3_meses - a.media_3_meses)
    .slice(0, 12)
    .map((row) => ({
      ...row,
      no_mes: reais(row.no_mes),
      media_3_meses: reais(row.media_3_meses),
      limite_mensal: reaisOrNull(row.limite_mensal),
    }));

  const incomeThisMonth = monthSoFar.filter((t) => t.type === 'income').reduce((sum, t) => sum + t.amount_cents, 0);
  const installmentsAhead = input.futureInstallments
    .filter((f) => f.installment_group_id)
    .reduce((sum, f) => sum + f.amount_cents, 0);
  const purchaseGoal = input.profile.purchase_goal_name
    ? { nome: input.profile.purchase_goal_name, valor: reaisOrNull(input.profile.purchase_goal_cents) }
    : null;

  return {
    hoje: today,
    mes: c.monthName,
    etapa: { numero: plan.stage.step, de: 5, titulo: plan.stage.title, explicacao: plan.stage.body },
    objetivos_do_perfil: GOALS.filter((goal) => input.profile.goals.includes(goal.id)).map((goal) => goal.label),
    meta_de_compra: purchaseGoal,
    renda_mensal: reaisOrNull(c.income),
    renda_vem_de: c.activeIncomeRules.length ? 'recebimentos cadastrados' : 'valor informado no perfil',
    orcamento_mensal: reaisOrNull(c.budget),
    mes_atual: {
      dias_passados: c.elapsed,
      dias_no_mes: c.daysInMonth,
      gasto_ate_hoje: reais(c.spentSoFar),
      ainda_vence_no_mes: reais(c.upcomingCents),
      projecao_de_gasto_no_fim_do_mes: reais(c.projection),
      entradas_ate_hoje: reais(incomeThisMonth),
    },
    media_de_gastos_3_meses: reaisOrNull(c.avgExpense),
    gastos_essenciais_por_mes: reaisOrNull(c.essentialMonthly),
    gastos_essenciais_sao_estimativa: c.essentialIsEstimate,
    contas_fixas_por_mes: reais(c.fixedMonthly),
    gastos_por_categoria: byCategory,
    cartoes: c.nextBills.map((bill, index) => ({
      cartao: bill.card.name ?? `Cartão ${index + 1}`,
      proxima_fatura: reais(bill.cents),
      vence_em: bill.due,
      total_em_aberto: reais(bill.openCents),
      limite: reaisOrNull(bill.card.limit_cents),
    })),
    parcelas_e_faturas_do_proximo_mes: reais(c.nextMonthDebt),
    parcelas_futuras_total: reais(installmentsAhead),
    patrimonio: {
      total_guardado_e_aplicado: reais(c.totalInvested),
      guardado_no_mes: reais(c.savedThisMonth),
      resgatado_no_mes: reais(c.withdrawnThisMonth),
      media_guardada_por_mes: reaisOrNull(c.savedAvg),
      reserva_de_emergencia: {
        valor: reais(c.reserveCents),
        meses_de_essenciais_cobertos: c.reserveMonths === null ? null : Math.round(c.reserveMonths * 10) / 10,
        caixinha_com_nome_de_reserva: c.reserveIsNamed,
      },
      itens: c.investments.map((inv) => ({
        nome: inv.name,
        tipo: inv.kind,
        saldo: reais(c.balanceOf(inv.id)),
        meta: reaisOrNull(inv.target_cents),
        prazo: inv.target_date,
      })),
    },
    nomes_para_acoes: names
      ? {
          categorias_de_gasto: names.categories.filter((c) => c.type === 'expense').map((c) => c.name),
          categorias_de_entrada: names.categories.filter((c) => c.type === 'income').map((c) => c.name),
          contas: names.accounts.map((a) => a.name),
          cartoes: names.cards.map((card) => card.name),
          caixinhas: c.investments.map((inv) => inv.name),
        }
      : null,
    dicas_que_o_app_ja_mostrou: plan.insights.slice(0, 6).map((insight) => ({ tipo: insight.kind, titulo: insight.title })),
    referencias_mercado: {
      selic: `${MARKET.selic}% ao ano (${MARKET.selicAsOf})`,
      rotativo_do_cartao: `${MARKET.cardRevolving}% ao ano em média (${MARKET.cardRatesAsOf})`,
      parcelamento_da_fatura: `${MARKET.cardInstallment}% ao ano em média (${MARKET.cardRatesAsOf})`,
      ipca_12_meses: `${MARKET.ipca12m}% (${MARKET.ipcaAsOf})`,
    },
  };
}

export type AiSummary = ReturnType<typeof buildAiSummary>;
