/**
 * Regras de DÍVIDAS: faturas do cartão, uso do limite, parcelas e renda comprometida.
 * Etapa 2 (sair das dívidas caras).
 */
import { formatMonthName, formatShortDate } from '@/lib/dates';
import { formatBRLWhole as brl, formatPercent } from '@/lib/money';
import type { Rule } from '../context';
import { MARKET, PLANNING, SOURCES, pct } from '../references';
import { billsPressure, debtCommitment } from '../stage';

const WHY_REVOLVING =
  `Quem paga só uma parte da fatura cai no rotativo, que custava em média ${pct(MARKET.cardRevolving)} ao ano (${MARKET.cardRatesAsOf}, Banco Central). ` +
  'Desde 2024, os juros não podem passar de 100% da dívida original, mas ela ainda pode dobrar. ' +
  `Se não der para pagar tudo, o parcelamento da fatura (${pct(MARKET.cardInstallment)} ao ano) ou um empréstimo pessoal mais barato custam menos que o rotativo. ` +
  'E a partir de julho de 2027, deixar de pagar a fatura inteira em 3 meses de um período de 6 faz o banco reduzir o limite.';

/** As faturas que vêm por aí cabem no que sobra da renda? */
export const cardBills: Rule = (input, c) => {
  const pressure = billsPressure(c, input.today);
  if (!pressure.soon.length || !c.income) return null;
  const list = pressure.soon
    .map((bill) => `${bill.card.name ?? 'Cartão'}: ${brl(bill.cents)}, vence ${formatShortDate(bill.due)}`)
    .join(' · ');

  if (pressure.doesntFit && pressure.available !== null) {
    return {
      id: 'card-bills', kind: 'alert', priority: 93,
      title: pressure.soon.length > 1 ? 'As próximas faturas podem não caber no mês' : 'A próxima fatura pode não caber no mês',
      body: `${list}. Depois das contas fixas, sua renda deixa cerca de ${brl(Math.max(pressure.available, 0))}. Antes do vencimento, segure novas compras no cartão e veja o que dá para cortar.`,
      why: WHY_REVOLVING, source: SOURCES.rotativo, action: { label: 'Ver cartões', href: '/cartoes' },
    };
  }

  const share = pressure.billsSoonCents / c.income;
  if (share > 0.4) {
    return {
      id: 'card-bills', kind: 'tip', priority: 63, title: `As próximas faturas levam ${formatPercent(share)} da renda`,
      body: `${list}. Cabe no mês, mas sobra pouco para imprevistos: vale pegar leve no cartão até o vencimento.`,
      why: WHY_REVOLVING, source: SOURCES.rotativo,
    };
  }
  return null;
};

/** Uso do limite do cartão. */
export const cardLimit: Rule = (_, c) => {
  const worst = c.nextBills
    .filter((bill) => bill.card.limit_cents)
    .map((bill) => ({ ...bill, usage: bill.openCents / (bill.card.limit_cents as number) }))
    .sort((a, b) => b.usage - a.usage)[0];
  if (!worst || worst.usage < PLANNING.cardLimitWarning) return null;
  const full = worst.usage >= 0.95;
  return {
    id: 'card-limit', kind: full ? 'alert' : 'tip', priority: full ? 72 : 56,
    title: `${worst.card.name ?? 'Seu cartão'} está com ${formatPercent(Math.min(worst.usage, 1))} do limite usado`,
    body: `${brl(worst.openCents)} de ${brl(worst.card.limit_cents as number)} já estão comprometidos em faturas abertas. Limite quase cheio é sinal de que o cartão está fazendo o papel da renda.`,
    why: 'O limite do cartão não é dinheiro extra: é renda futura gasta hoje. Quando ele vive perto do teto, qualquer imprevisto empurra para o rotativo.',
    source: SOURCES.rotativo,
  };
};

/** Quanto da renda do próximo mês já está comprometido com parcelas e faturas. */
export const debtCommitmentRule: Rule = (_, c) => {
  const share = debtCommitment(c);
  if (share === null || share <= PLANNING.debtCommitmentMax) return null;
  const month = formatMonthName(c.nextMonth).toLowerCase();
  return {
    id: 'debt-commitment', kind: 'alert', priority: 88,
    title: `${formatPercent(share)} da renda de ${month} já está comprometida`,
    body: `Parcelas e faturas que vencem em ${month} somam ${brl(c.nextMonthDebt)}. Até esse número baixar, evite parcelar compras novas.`,
    why: 'Especialistas usam 30% da renda como teto prudente para dívidas e parcelas (é um parâmetro, não uma lei). As famílias brasileiras estão em cerca de 29%, o maior nível desde 2005. Acima disso, sobra pouco para o básico e para imprevistos.',
    source: SOURCES.endividamento,
  };
};

/** Parcelas que ainda vão cair nos próximos meses. */
export const futureInstallments: Rule = (input, c) => {
  const items = input.futureInstallments.filter((i) => i.installment_group_id);
  if (!items.length) return null;
  const total = items.reduce((sum, i) => sum + i.amount_cents, 0);
  const last = items.reduce((max, i) => (i.charged_on > max ? i.charged_on : max), items[0].charged_on);
  const until = `${formatMonthName(last).toLowerCase()} de ${last.slice(0, 4)}`;
  if (c.goals.has('get_out_of_debt')) {
    return { id: 'installments', kind: 'alert', priority: 80, title: `Você tem ${brl(total)} em parcelas pela frente`,
      body: `Elas vão até ${until}. Enquanto o objetivo é sair das dívidas, evite novas compras parceladas: cada uma prende um pedaço da renda dos próximos meses.`,
      why: 'Na hora de quitar, a matemática manda pagar primeiro a dívida de juro mais alto (cartão e cheque especial antes de tudo). Um estudo da Kellogg (2012) mostrou que quitar as menores primeiro também funciona, pela motivação de cada vitória. O importante é escolher um método e não parar.',
      source: SOURCES.kellogg };
  }
  return { id: 'installments', kind: 'tip', priority: 35, title: `${brl(total)} em parcelas até ${until}`,
    body: 'Lembre disso antes de parcelar algo novo: parcela pequena somada vira um gasto fixo grande.',
    why: 'Parcela "sem juros" não é de graça para o orçamento: ela reduz o quanto você pode gastar e guardar nos próximos meses.' };
};
