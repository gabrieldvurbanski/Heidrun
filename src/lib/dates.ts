/**
 * Funções de data. Usamos sempre o formato ISO 'AAAA-MM-DD' (o mesmo do banco),
 * no horário LOCAL do aparelho, para "hoje" ser o hoje da pessoa.
 */

const pad = (value: number) => String(value).padStart(2, '0');

/** Date -> '2026-11-18' (horário local). */
export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

/** '2026-11-18' -> Date ao meio-dia (evita o fuso horário mudar o dia). */
export function parseISODate(iso: string): Date {
  return new Date(`${iso}T12:00:00`);
}

/** Soma (ou subtrai) dias: addDays('2026-11-01', -1) -> '2026-10-31'. */
export function addDays(iso: string, days: number): string {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

/** Primeiro dia do mês, deslocado em N meses: monthStart('2026-11-18', -1) -> '2026-10-01'. */
export function monthStart(iso: string, offsetMonths = 0): string {
  const date = parseISODate(iso);
  return toISODate(new Date(date.getFullYear(), date.getMonth() + offsetMonths, 1, 12));
}

/** Último dia do mês: monthEnd('2026-02-10') -> '2026-02-28'. */
export function monthEnd(iso: string): string {
  const date = parseISODate(iso);
  return toISODate(new Date(date.getFullYear(), date.getMonth() + 1, 0, 12));
}

/** Primeiro dia do ano: '2026-11-18' -> '2026-01-01'. */
export function yearStart(iso: string): string {
  return `${iso.slice(0, 4)}-01-01`;
}

/** Dias que faltam no mês, contando hoje. 18/11 -> 13. */
export function daysLeftInMonth(iso: string): number {
  return parseISODate(monthEnd(iso)).getDate() - parseISODate(iso).getDate() + 1;
}

const monthLong = new Intl.DateTimeFormat('pt-BR', { month: 'long' });
const monthShort = new Intl.DateTimeFormat('pt-BR', { month: 'short' });
const dayMonth = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' });

/** '2026-11-18' -> 'Novembro' */
export function formatMonthName(iso: string): string {
  const name = monthLong.format(parseISODate(iso));
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** '2026-11-18' -> 'nov' */
export function formatMonthShort(iso: string): string {
  return monthShort.format(parseISODate(iso)).replace('.', '');
}

/** '2026-11-18' -> '18 de nov' */
export function formatShortDate(iso: string): string {
  return dayMonth.format(parseISODate(iso)).replace('.', '');
}

/** Rótulo amigável para listas: 'Hoje', 'Ontem' ou '18 de nov'. */
export function formatRelativeDay(iso: string, today: string = todayISO()): string {
  if (iso === today) return 'Hoje';
  if (iso === addDays(today, -1)) return 'Ontem';
  return formatShortDate(iso);
}

/** '18/11/2026' -> '2026-11-18' (ou null se a data não existir). */
export function parseBRDate(text: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!match) return null;
  const [, day, month, year] = match;
  const iso = `${year}-${month}-${day}`;
  return toISODate(parseISODate(iso)) === iso ? iso : null;
}

/** '2026-11-18' -> '18/11/2026' */
export function formatBRDate(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}
