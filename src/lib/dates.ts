/** Funções de data usadas no painel. Datas no formato ISO: '2026-11-18'. */

/** Converte '2026-11-18' em Date ao meio-dia (evita o fuso horário mudar o dia). */
export function parseISODate(iso: string): Date {
  return new Date(`${iso}T12:00:00`);
}

/** Dias que faltam no mês, contando hoje. 18/11 -> 13. */
export function daysLeftInMonth(iso: string): number {
  const date = parseISODate(iso);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return lastDay - date.getDate() + 1;
}

const shortDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' });

/** '2026-11-18' -> '18 de nov' */
export function formatShortDate(iso: string): string {
  return shortDate.format(parseISODate(iso)).replace('.', '');
}
