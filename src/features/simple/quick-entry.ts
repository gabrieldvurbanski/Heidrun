/**
 * "GASTEI" EM 2 TOQUES: quais categorias aparecem e com o que se paga por padrão.
 * Funções PURAS (testadas em simple.test.ts).
 */
import type { Account, Category, CreditCard, Transaction } from '@/lib/database.types';

type CategoryLite = Pick<Category, 'id' | 'name' | 'type' | 'sort_order'> & Partial<Pick<Category, 'icon'>>;

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

/**
 * As categorias de gasto que aparecem como botões grandes: as que a pessoa mais usou
 * nos últimos meses primeiro, depois a ordem do app. "Outros" fica sempre por último.
 */
export function quickCategories<T extends CategoryLite>(
  categories: T[],
  recent: Pick<Transaction, 'type' | 'category_id'>[],
  max = 8,
): T[] {
  const uses = new Map<string, number>();
  for (const t of recent) if (t.type === 'expense' && t.category_id) uses.set(t.category_id, (uses.get(t.category_id) ?? 0) + 1);
  const expense = categories.filter((c) => c.type === 'expense');
  const others = expense.find((c) => normalize(c.name) === 'outros');
  const ranked = expense
    .filter((c) => c !== others)
    .sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0) || a.sort_order - b.sort_order);
  return others ? [...ranked.slice(0, max - 1), others] : ranked.slice(0, max);
}

export type PaymentOption = { value: string; label: string };

/** Opções de "pagar com": cartões primeiro (é como ela paga quase tudo), depois as contas. */
export function paymentOptions(cards: Pick<CreditCard, 'id' | 'name'>[], accounts: Pick<Account, 'id' | 'name'>[]): PaymentOption[] {
  return [
    ...cards.map((card) => ({ value: `card:${card.id}`, label: card.name })),
    ...accounts.map((account) => ({ value: `account:${account.id}`, label: account.name })),
  ];
}

/** A forma de pagamento de sempre: a última usada (se ainda existe) ou a primeira da lista. */
export function defaultPayment(saved: string | null, options: PaymentOption[]): string | null {
  if (saved && options.some((o) => o.value === saved)) return saved;
  return options[0]?.value ?? null;
}

/** "card:<id>" ou "account:<id>" -> as colunas do lançamento. */
export function paymentColumns(
  choice: string,
  cards: Pick<CreditCard, 'id' | 'payment_account_id'>[],
): { account_id: string; credit_card_id: string | null } | null {
  if (choice.startsWith('card:')) {
    const card = cards.find((c) => c.id === choice.slice(5));
    return card ? { account_id: card.payment_account_id, credit_card_id: card.id } : null;
  }
  if (choice.startsWith('account:')) return { account_id: choice.slice(8), credit_card_id: null };
  return null;
}

/** Teclado numérico: digitar "5", "0" -> R$ 0,50 (como na maquininha). Limite de R$ 99.999,99. */
export function pressKey(cents: number, key: string): number {
  if (key === 'apagar') return Math.floor(cents / 10);
  if (key === '00') return cents * 100 > 9_999_999 ? cents : cents * 100;
  const digit = Number(key);
  if (!Number.isInteger(digit) || digit < 0 || digit > 9) return cents;
  const next = cents * 10 + digit;
  return next > 9_999_999 ? cents : next;
}
