/**
 * Cálculos da tela de Relatórios. Funções PURAS (sem tela, sem banco), testadas em report.test.ts.
 *
 * Como o resto do app, tudo usa a DATA DE COBRANÇA (charged_on): compra no cartão conta
 * no mês em que a fatura vence. E o relatório vai só até hoje (o que já aconteceu).
 */
import { inRange, totals } from '@/features/finance/summaries';
import type { Account, Category, CreditCard, Transaction } from '@/lib/database.types';
import { formatMonthName, formatMonthShort, monthEnd, monthStart, yearStart } from '@/lib/dates';

export type PeriodPreset = 'mes' | 'mes-passado' | '3m' | '6m' | 'ano' | '12m';

export const PERIOD_OPTIONS: { value: PeriodPreset; label: string }[] = [
  { value: 'mes', label: 'Este mês' },
  { value: 'mes-passado', label: 'Mês passado' },
  { value: '3m', label: '3 meses' },
  { value: '6m', label: '6 meses' },
  { value: 'ano', label: 'Este ano' },
  { value: '12m', label: '12 meses' },
];

export type Period = {
  from: string;
  to: string;
  /** Mês em que o período termina (primeiro dia). */
  endMonth: string;
  /** Quantos meses (inteiros ou não) o período cobre. */
  months: number;
};

const monthsBetween = (fromISO: string, toISO: string) =>
  (Number(toISO.slice(0, 4)) - Number(fromISO.slice(0, 4))) * 12 + Number(toISO.slice(5, 7)) - Number(fromISO.slice(5, 7)) + 1;

/** Datas do período escolhido. Termina sempre hoje, exceto "Mês passado" (que já fechou). */
export function periodRange(preset: PeriodPreset, today: string): Period {
  const build = (from: string, to: string): Period => ({ from, to, endMonth: monthStart(to), months: monthsBetween(from, to) });
  switch (preset) {
    case 'mes':
      return build(monthStart(today), today);
    case 'mes-passado': {
      const start = monthStart(today, -1);
      return build(start, monthEnd(start));
    }
    case '3m':
      return build(monthStart(today, -2), today);
    case '6m':
      return build(monthStart(today, -5), today);
    case 'ano':
      return build(yearStart(today), today);
    case '12m':
      return build(monthStart(today, -11), today);
  }
}

/** O gráfico mês a mês mostra pelo menos 6 meses (para dar contexto) e no máximo 12. */
export function chartMonths(period: Period): number {
  return Math.min(Math.max(period.months, 6), 12);
}

/** De quando até quando buscar no banco: o período E os meses do gráfico. */
export function fetchRange(period: Period): { from: string; to: string } {
  const chartStart = monthStart(period.endMonth, -(chartMonths(period) - 1));
  return { from: chartStart < period.from ? chartStart : period.from, to: period.to };
}

/** "Pagar com": 'all', 'account:<id>' (direto na conta, sem cartão) ou 'card:<id>'. */
export type PaymentFilter = string;

type Payable = Pick<Transaction, 'account_id' | 'credit_card_id'>;

export function filterByPayment<T extends Payable>(items: T[], filter: PaymentFilter): T[] {
  if (filter.startsWith('card:')) return items.filter((item) => item.credit_card_id === filter.slice(5));
  if (filter.startsWith('account:')) return items.filter((item) => !item.credit_card_id && item.account_id === filter.slice(8));
  return items;
}

type Movement = Pick<Transaction, 'type' | 'amount_cents' | 'charged_on' | 'category_id'>;

export type MonthFlow = { monthISO: string; label: string; fullLabel: string; incomeCents: number; expenseCents: number };

/** Entradas e saídas de cada mês, terminando em `endMonth` (o mês atual só até `today`). */
export function monthlyFlows(items: Movement[], endMonth: string, count: number, today: string): MonthFlow[] {
  const result: MonthFlow[] = [];
  for (let offset = count - 1; offset >= 0; offset--) {
    const start = monthStart(endMonth, -offset);
    const end = monthEnd(start) < today ? monthEnd(start) : today;
    const { incomeCents, expenseCents } = totals(inRange(items, start, end));
    result.push({
      monthISO: start,
      label: formatMonthShort(start),
      fullLabel: `${formatMonthName(start)} de ${start.slice(0, 4)}`,
      incomeCents,
      expenseCents,
    });
  }
  return result;
}

/** Os maiores gastos do período (para "onde foi o grosso do dinheiro"). */
export function topExpenses<T extends Pick<Transaction, 'type' | 'amount_cents'>>(items: T[], count = 5): T[] {
  return items
    .filter((item) => item.type === 'expense')
    .sort((a, b) => b.amount_cents - a.amount_cents)
    .slice(0, count);
}

// ---------------------------------------------------------------------------
// Exportação CSV (abre no Excel e no Google Planilhas em português)
// ---------------------------------------------------------------------------

type CsvLookups = {
  categories: Pick<Category, 'id' | 'name'>[];
  accounts: Pick<Account, 'id' | 'name'>[];
  cards: Pick<CreditCard, 'id' | 'name'>[];
};

type CsvRow = Pick<
  Transaction,
  | 'type'
  | 'amount_cents'
  | 'occurred_on'
  | 'charged_on'
  | 'description'
  | 'category_id'
  | 'account_id'
  | 'credit_card_id'
  | 'installment_number'
  | 'installment_count'
>;

const CSV_HEADER = ['Data da compra', 'Data de cobrança', 'Tipo', 'Categoria', 'Descrição', 'Valor (R$)', 'Pagar com', 'Parcela'];

const brDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** Centavos -> "1234,56" (vírgula decimal, sem separador de milhar: a planilha entende como número). */
const csvMoney = (cents: number) => {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, '0')}`;
};

/**
 * Texto livre (descrição, nomes): entre aspas quando precisa, e protegido contra "fórmulas"
 * (um texto que começa com =, +, - ou @ poderia virar fórmula ao abrir na planilha).
 */
function csvText(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[;"\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/**
 * Monta o CSV dos lançamentos: separador ";" e vírgula decimal (padrão brasileiro),
 * com marca UTF-8 no início para o Excel mostrar os acentos certos.
 * Entradas positivas, saídas negativas. Ordenado do mais antigo para o mais novo.
 */
export function buildCsv(items: CsvRow[], lookups: CsvLookups): string {
  const name = (list: { id: string; name: string }[], id: string | null) => (id ? (list.find((x) => x.id === id)?.name ?? '') : '');
  const rows = [...items]
    .sort((a, b) => a.charged_on.localeCompare(b.charged_on) || a.occurred_on.localeCompare(b.occurred_on))
    .map((item) =>
      [
        brDate(item.occurred_on),
        brDate(item.charged_on),
        item.type === 'income' ? 'Entrada' : 'Saída',
        csvText(name(lookups.categories, item.category_id) || 'Sem categoria'),
        csvText(item.description ?? ''),
        csvMoney(item.type === 'income' ? item.amount_cents : -item.amount_cents),
        csvText(item.credit_card_id ? `${name(lookups.cards, item.credit_card_id)} (cartão)` : name(lookups.accounts, item.account_id)),
        item.installment_number && item.installment_count ? `${item.installment_number}/${item.installment_count}` : '',
      ].join(';'),
    );
  return `﻿${[CSV_HEADER.join(';'), ...rows].join('\r\n')}\r\n`;
}

/** Nome do arquivo: heidrun-2026-11-01-a-2026-11-30.csv */
export function csvFileName(period: Pick<Period, 'from' | 'to'>): string {
  return `heidrun-${period.from}-a-${period.to}.csv`;
}
