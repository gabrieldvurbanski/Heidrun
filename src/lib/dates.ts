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

/** '2027-01-15' -> 'jan/27' */
export function formatMonthYearShort(iso: string): string {
  return `${formatMonthShort(iso)}/${iso.slice(2, 4)}`;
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

/** Máscara de data enquanto digita: '1403' -> '14/03', '14031995' -> '14/03/1995'. */
export function maskBRDate(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

const isLeapYear = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

/**
 * Hoje é aniversário? Compara só dia e mês.
 * Quem nasceu em 29/02 comemora em 28/02 nos anos que não são bissextos.
 */
export function isBirthday(birthISO: string, todayISO: string): boolean {
  const birth = birthISO.slice(5); // 'MM-DD'
  const today = todayISO.slice(5);
  if (birth === today) return true;
  return birth === '02-29' && today === '02-28' && !isLeapYear(Number(todayISO.slice(0, 4)));
}

/** Idade completa em anos numa data. */
export function ageOn(birthISO: string, todayISO: string): number {
  const years = Number(todayISO.slice(0, 4)) - Number(birthISO.slice(0, 4));
  return todayISO.slice(5) >= birthISO.slice(5) ? years : years - 1;
}

/** Dia N de um mês (ISO do mês), ou o último dia se o mês for mais curto. dueDate(31, '2026-02-01') -> '2026-02-28'. */
export function dayOfMonthIn(day: number, monthISO: string): string {
  const lastDay = parseISODate(monthEnd(monthISO)).getDate();
  return `${monthISO.slice(0, 7)}-${pad(Math.min(day, lastDay))}`;
}

/** Mesmo dia N meses depois (ajustando fim de mês): addMonths('2026-01-31', 1) -> '2026-02-28'. */
export function addMonths(iso: string, months: number): string {
  return dayOfMonthIn(Number(iso.slice(8, 10)), monthStart(iso, months));
}

/** Dia do mês de uma data ISO: '2026-11-18' -> 18. */
export function dayOf(iso: string): number {
  return Number(iso.slice(8, 10));
}

/**
 * N-ésimo dia útil do mês (segunda a sexta; feriados ainda não contam).
 * Se o mês tiver menos dias úteis que N, devolve o último dia útil. Igual à função do banco.
 */
export function nthBusinessDay(n: number, monthISO: string): string {
  const start = monthStart(monthISO);
  const end = monthEnd(start);
  let found: string | null = null;
  let count = 0;
  for (let day = start; day <= end; day = addDays(day, 1)) {
    const weekday = parseISODate(day).getDay(); // 0 = domingo, 6 = sábado
    if (weekday === 0 || weekday === 6) continue;
    found = day;
    count += 1;
    if (count === n) break;
  }
  return found ?? end;
}
