/**
 * LIMITES POR CATEGORIA: quanto de cada limite já foi usado no mês.
 * Função PURA (testada em category-limits.test.ts).
 *
 * Conta tudo o que é cobrado no mês (pela data de cobrança, como o resto do app),
 * inclusive o que já está agendado para os próximos dias: conta marcada é dinheiro comprometido.
 */
import type { Category, Transaction } from '@/lib/database.types';
import { dayOf, monthEnd, monthStart } from '@/lib/dates';

export type LimitStatus = 'ok' | 'atencao' | 'estourou';

/** A partir de quanto do limite usado o app avisa ("atenção"). */
export const WARN_RATIO = 0.8;

type Movement = Pick<Transaction, 'type' | 'amount_cents' | 'charged_on' | 'category_id'>;
type LimitedCategory = Pick<Category, 'id' | 'name'> & Partial<Pick<Category, 'type' | 'monthly_limit_cents'>>;

export type CategoryLimitProgress = {
  id: string;
  name: string;
  limitCents: number;
  /** Cobrado no mês, incluindo o agendado. */
  spentCents: number;
  /** Quanto ainda cabe (0 se estourou). */
  remainingCents: number;
  ratio: number;
  /** No ritmo do dia a dia, como o mês deve fechar nesta categoria. */
  projectedCents: number;
  status: LimitStatus;
};

const spentIn = (items: Movement[], categoryId: string) =>
  items.reduce((sum, t) => (t.type === 'expense' && t.category_id === categoryId ? sum + t.amount_cents : sum), 0);

/** Situação de cada categoria que tem limite, da mais apertada para a mais folgada. */
export function categoryLimitProgress(items: Movement[], categories: LimitedCategory[], today: string): CategoryLimitProgress[] {
  const start = monthStart(today);
  const end = monthEnd(today);
  const month = items.filter((t) => t.charged_on >= start && t.charged_on <= end);
  const elapsed = dayOf(today);
  const daysInMonth = dayOf(end);

  return categories
    .filter((c): c is LimitedCategory & { monthly_limit_cents: number } => Boolean(c.monthly_limit_cents) && c.type !== 'income')
    .map((category) => {
      const limitCents = category.monthly_limit_cents;
      const spentCents = spentIn(month, category.id);
      const soFar = spentIn(month.filter((t) => t.charged_on <= today), category.id);
      const scheduled = spentCents - soFar;
      // Projeção: o que já passou, no ritmo diário, até o fim do mês + o que já está agendado.
      const projectedCents = Math.round((soFar / elapsed) * daysInMonth) + scheduled;
      const ratio = spentCents / limitCents;
      // "Atenção": passou de 80%, ou (depois dos primeiros dias) o ritmo leva a fechar acima do limite.
      const status: LimitStatus =
        ratio >= 1 ? 'estourou' : ratio >= WARN_RATIO || (elapsed >= 5 && projectedCents > limitCents * 1.05) ? 'atencao' : 'ok';
      return {
        id: category.id,
        name: category.name,
        limitCents,
        spentCents,
        remainingCents: Math.max(limitCents - spentCents, 0),
        ratio,
        projectedCents,
        status,
      };
    })
    .sort((a, b) => b.ratio - a.ratio);
}

/**
 * Sugestão de limite: a média dos meses anteriores com gasto na categoria (até 3),
 * arredondada para cima em R$ 10. null sem histórico.
 */
export function suggestedLimitCents(items: Movement[], categoryId: string, today: string): number | null {
  const months = [1, 2, 3]
    .map((offset) => {
      const from = monthStart(today, -offset);
      return spentIn(
        items.filter((t) => t.charged_on >= from && t.charged_on <= monthEnd(from)),
        categoryId,
      );
    })
    .filter((cents) => cents > 0);
  if (!months.length) return null;
  const average = months.reduce((sum, cents) => sum + cents, 0) / months.length;
  return Math.ceil(average / 1000) * 1000;
}

/**
 * Prévia no formulário: como fica o limite da categoria se este gasto for salvo.
 * `monthItems` = o que já está cobrado no mesmo mês em que este gasto será cobrado.
 */
export function previewWithExpense(limitCents: number, alreadyCents: number, newCents: number) {
  const afterCents = alreadyCents + newCents;
  const ratio = afterCents / limitCents;
  const status: LimitStatus = ratio > 1 ? 'estourou' : ratio >= WARN_RATIO ? 'atencao' : 'ok';
  return { afterCents, ratio, status, overCents: Math.max(afterCents - limitCents, 0) };
}
