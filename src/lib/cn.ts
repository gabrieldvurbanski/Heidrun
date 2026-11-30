/** Junta classes do Tailwind ignorando valores vazios: cn('a', cond && 'b') */
export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}
