/**
 * FERIADOS NACIONAIS do calendário bancário (os dias em que os bancos não funcionam no país todo).
 * Usado para achar o "N-ésimo dia útil" (ex.: salário no 5º dia útil). Igual à função do banco de dados.
 *
 * Fixos: 1/1, 21/4, 1/5, 7/9, 12/10, 2/11, 15/11, 20/11 (Consciência Negra, nacional desde 2024) e 25/12.
 * Móveis (dependem da Páscoa): Carnaval (segunda e terça), Sexta-feira Santa e Corpus Christi.
 * Feriados estaduais e municipais NÃO entram (mudam de cidade para cidade).
 */
// Sem importar de dates.ts (que usa este arquivo): contas de data próprias, em UTC, sem fuso.
const pad = (n: number) => String(n).padStart(2, '0');
const toUTC = (iso: string) => new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))));
const fromUTC = (date: Date) => `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
const addDays = (iso: string, days: number) => {
  const date = toUTC(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return fromUTC(date);
};

/** Domingo de Páscoa (algoritmo de Meeus/Butcher, calendário gregoriano). */
export function easterSunday(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${pad(month)}-${pad(day)}`;
}

const cache = new Map<number, Map<string, string>>();

/** Os feriados nacionais de um ano: data -> nome. */
export function holidaysOf(year: number): Map<string, string> {
  const cached = cache.get(year);
  if (cached) return cached;
  const easter = easterSunday(year);
  const list: [string, string][] = [
    [`${year}-01-01`, 'Confraternização Universal'],
    [addDays(easter, -48), 'Carnaval'],
    [addDays(easter, -47), 'Carnaval'],
    [addDays(easter, -2), 'Sexta-feira Santa'],
    [`${year}-04-21`, 'Tiradentes'],
    [`${year}-05-01`, 'Dia do Trabalho'],
    [addDays(easter, 60), 'Corpus Christi'],
    [`${year}-09-07`, 'Independência'],
    [`${year}-10-12`, 'Nossa Senhora Aparecida'],
    [`${year}-11-02`, 'Finados'],
    [`${year}-11-15`, 'Proclamação da República'],
    ...(year >= 2024 ? ([[`${year}-11-20`, 'Consciência Negra']] as [string, string][]) : []),
    [`${year}-12-25`, 'Natal'],
  ];
  const map = new Map(list);
  cache.set(year, map);
  return map;
}

/** Nome do feriado nacional nesta data (ou null). */
export function holidayName(iso: string): string | null {
  return holidaysOf(Number(iso.slice(0, 4))).get(iso) ?? null;
}

/** Dia útil = segunda a sexta e não é feriado nacional. */
export function isBusinessDay(iso: string): boolean {
  const weekday = toUTC(iso).getUTCDay(); // 0 = domingo, 6 = sábado
  return weekday !== 0 && weekday !== 6 && !holidayName(iso);
}
