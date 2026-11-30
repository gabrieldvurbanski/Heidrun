/**
 * PRÉVIA DA IMPORTAÇÃO: decide, para cada linha do extrato, se é gasto ou entrada, a categoria
 * sugerida, se já foi registrada e se deve ficar de fora. Função PURA (testada em prepare.test.ts).
 * A pessoa revê tudo antes de importar: aqui só vêm sugestões.
 */
import type { Category, Transaction, TransactionType } from '@/lib/database.types';
import { addDays } from '@/lib/dates';
import type { RawEntry } from './parse';

export type Destination = { kind: 'account'; accountId: string } | { kind: 'card'; cardId: string; paymentAccountId: string };

export type ImportRow = {
  /** Código único do lançamento (vira external_id no banco: evita importar duas vezes). */
  externalId: string;
  date: string;
  description: string;
  amountCents: number; // sempre positivo
  type: TransactionType;
  categoryId: string | null;
  /** Vai ser importado? (a pessoa pode mudar) */
  include: boolean;
  /** Por que ficou de fora (ou o alerta), para mostrar na prévia. */
  note: string | null;
};

type Existing = Pick<
  Transaction,
  'type' | 'amount_cents' | 'occurred_on' | 'description' | 'category_id' | 'account_id' | 'credit_card_id' | 'external_id'
>;
type CategoryLike = Pick<Category, 'id' | 'name' | 'type'>;

export const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// ---------------------------------------------------------------------------
// Categorias sugeridas
// ---------------------------------------------------------------------------

/**
 * Palavras que indicam a categoria (para as categorias padrão do app). A ordem importa:
 * as mais específicas primeiro ("amazon prime" é assinatura; "amazon" sozinho é compra).
 */
const KEYWORDS: { names: string[]; type: TransactionType; words: string[] }[] = [
  {
    names: ['Assinaturas'],
    type: 'expense',
    words: [
      'netflix',
      'spotify',
      'disney',
      'prime video',
      'amazon prime',
      'hbo',
      'globoplay',
      'youtube premium',
      'deezer',
      'apple.com',
      'icloud',
      'google one',
      'chatgpt',
      'openai',
      'anthropic',
      'claude.ai',
      'adobe',
      'microsoft 365',
      'gympass',
      'wellhub',
      'smart fit',
      'smartfit',
      'academia',
    ],
  },
  {
    names: ['Compras'],
    type: 'expense',
    words: [
      'mercado livre',
      'mercadolivre',
      'mercadopago',
      'shopee',
      'amazon',
      'magalu',
      'magazine luiza',
      'americanas',
      'shein',
      'aliexpress',
      'renner',
      'riachuelo',
      'zara',
      'centauro',
      'netshoes',
      'kabum',
      'casas bahia',
      'leroy merlin',
    ],
  },
  {
    names: ['Mercado', 'Supermercado'],
    type: 'expense',
    words: [
      'mercado',
      'supermercado',
      'supermerc',
      'atacadao',
      'atacadista',
      'assai',
      'carrefour',
      'pao de acucar',
      'hortifruti',
      'sacolao',
      'hiper',
      'muffato',
      'condor',
      'angeloni',
      'zaffari',
      'savegnago',
      'bompreco',
      'guanabara',
    ],
  },
  {
    names: ['Restaurantes', 'Alimentação'],
    type: 'expense',
    words: [
      'ifood',
      'rappi',
      'restaurante',
      'lanchonete',
      'padaria',
      'pizzaria',
      'pizza',
      'burger',
      'mcdonalds',
      'mc donalds',
      'subway',
      'cafeteria',
      'starbucks',
      'churrascaria',
      'sushi',
      'ze delivery',
      'bar e',
    ],
  },
  {
    names: ['Transporte'],
    type: 'expense',
    words: [
      'uber',
      '99app',
      '99 pop',
      '99pop',
      'cabify',
      'posto',
      'combustivel',
      'shell',
      'ipiranga',
      'petrobras',
      'estacionamento',
      'pedagio',
      'sem parar',
      'conectcar',
      'veloe',
      'metro',
      'bilhete unico',
      'onibus',
    ],
  },
  {
    names: ['Saúde'],
    type: 'expense',
    words: [
      'farmacia',
      'drogaria',
      'drogasil',
      'droga raia',
      'raia',
      'pague menos',
      'panvel',
      'unimed',
      'hospital',
      'clinica',
      'laboratorio',
      'odonto',
      'dentista',
      'amil',
      'hapvida',
      'sulamerica saude',
    ],
  },
  {
    names: ['Educação'],
    type: 'expense',
    words: ['escola', 'colegio', 'faculdade', 'universidade', 'curso', 'udemy', 'alura', 'livraria'],
  },
  {
    names: ['Lazer'],
    type: 'expense',
    words: [
      'cinema',
      'cinemark',
      'ingresso',
      'sympla',
      'teatro',
      'steam',
      'playstation',
      'xbox',
      'nintendo',
      'hotel',
      'airbnb',
      'booking',
      'decolar',
    ],
  },
  {
    names: ['Moradia', 'Casa'],
    type: 'expense',
    words: [
      'aluguel',
      'condominio',
      'iptu',
      'energia',
      'enel',
      'cemig',
      'copel',
      'celesc',
      'coelba',
      'equatorial',
      'neoenergia',
      'sabesp',
      'sanepar',
      'copasa',
      'cedae',
      'embasa',
      'comgas',
      'internet',
      'vivo',
      'claro',
      'tim',
    ],
  },
  {
    names: ['Salário'],
    type: 'income',
    words: ['salario', 'folha de pagamento', 'pagamento de salario', 'proventos', 'remuneracao'],
  },
  { names: ['Rendimentos'], type: 'income', words: ['rendimento', 'juros', 'dividendo', 'jcp'] },
];

const FALLBACK: Record<TransactionType, string> = { expense: 'Outros', income: 'Outras entradas' };

/** "PIX ENVIADO - Padaria Pão Quente 123" -> "padaria pao quente": o que identifica o lugar. */
export function descriptionKey(description: string): string {
  return normalize(description)
    .replace(
      /\b(pix|ted|doc|transferencia|enviad[oa]|recebid[oa]|compra|pagamento|pgto|no debito|no credito|cartao|debito|credito|parcela)\b/g,
      ' ',
    )
    .replace(/[^a-z ]/g, ' ')
    .split(' ')
    .filter((word) => word.length >= 3)
    .slice(0, 3)
    .join(' ');
}

/**
 * Categoria sugerida: 1º o que a PESSOA já usou para a mesma descrição;
 * 2º palavras conhecidas (mercado, uber, farmácia...); 3º "Outros"/"Outras entradas".
 */
export function suggestCategory(
  description: string,
  type: TransactionType,
  categories: CategoryLike[],
  learned: Map<string, string>,
): string | null {
  const key = descriptionKey(description);
  const fromHistory = key ? learned.get(`${type}:${key}`) : undefined;
  if (fromHistory && categories.some((c) => c.id === fromHistory)) return fromHistory;

  const text = ` ${normalize(description)} `;
  const byName = (names: string[]) =>
    categories.find((c) => c.type === type && names.some((name) => normalize(c.name) === normalize(name)))?.id ?? null;
  for (const rule of KEYWORDS) {
    if (rule.type !== type) continue;
    if (rule.words.some((word) => new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(text))) {
      const id = byName(rule.names);
      if (id) return id;
    }
  }
  return byName([FALLBACK[type]]);
}

/** O que a pessoa já categorizou: descrição -> categoria (vale a mais recente). */
export function learnCategories(existing: Existing[]): Map<string, string> {
  const learned = new Map<string, string>();
  const sorted = [...existing].sort((a, b) => a.occurred_on.localeCompare(b.occurred_on));
  for (const t of sorted) {
    const key = t.description ? descriptionKey(t.description) : '';
    if (key && t.category_id) learned.set(`${t.type}:${key}`, t.category_id);
  }
  return learned;
}

// ---------------------------------------------------------------------------
// O que fica de fora
// ---------------------------------------------------------------------------

/** Pagar a fatura não é gasto novo: as compras do cartão já contam uma por uma. */
const CARD_BILL = /\b(fatura|cartao de credito|pgto cartao|pagamento cartao|pagamento de cartao|pag fatura)\b/;
/** Guardar/resgatar não é gasto nem renda (no app, isso vai em Investir). */
const SAVINGS =
  /\b(aplicacao|resgate|rdb|cdb|lci|lca|tesouro direto|poupanca|caixinha|cofrinho|porquinho|guardad[oa]|investimento|corretora)\b/;

// ---------------------------------------------------------------------------
// Montagem da prévia
// ---------------------------------------------------------------------------

type BuildOptions = {
  destination: Destination;
  categories: CategoryLike[];
  /** Lançamentos já registrados (no período do extrato e um pouco antes) para achar repetidos. */
  existing: Existing[];
  /** A pessoa disse que os sinais vieram trocados. */
  invert?: boolean;
};

export function buildImportRows(
  entries: RawEntry[],
  { destination, categories, existing, invert = false }: BuildOptions,
): ImportRow[] {
  const destId = destination.kind === 'account' ? destination.accountId : destination.cardId;
  const learned = learnCategories(existing);
  const imported = new Set(existing.map((t) => t.external_id).filter(Boolean));
  // Repetidos "prováveis": lançamentos digitados à mão (sem external_id) no mesmo lugar.
  const manual = existing.filter(
    (t) =>
      !t.external_id &&
      (destination.kind === 'card'
        ? t.credit_card_id === destination.cardId
        : !t.credit_card_id && t.account_id === destination.accountId),
  );
  const used = new Set<Existing>();

  // Na conta, negativo = saiu. No cartão, vale o sinal da MAIORIA (as compras): cada banco usa um.
  let expenseIsNegative = true;
  if (destination.kind === 'card') {
    const negatives = entries.filter((e) => e.amountCents < 0).length;
    expenseIsNegative = negatives >= entries.length - negatives;
  }
  if (invert) expenseIsNegative = !expenseIsNegative;

  const seen = new Map<string, number>();
  return entries.map((entry) => {
    const type: TransactionType = entry.amountCents < 0 === expenseIsNegative ? 'expense' : 'income';
    const amountCents = Math.abs(entry.amountCents);
    const text = normalize(entry.description);

    // Código único: o do banco (OFX) ou um calculado (CSV). Linhas idênticas no mesmo arquivo ganham 1, 2, 3...
    const base = entry.bankId
      ? `ofx:${destId}:${entry.bankId}`
      : `csv:${destId}:${entry.date}:${entry.amountCents}:${text.replace(/[^a-z0-9]/g, '').slice(0, 60)}`;
    const nth = (seen.get(base) ?? 0) + 1;
    seen.set(base, nth);
    const externalId = (nth > 1 ? `${base}:${nth}` : base).slice(0, 200);

    const row: ImportRow = {
      externalId,
      date: entry.date,
      description: entry.description.slice(0, 80),
      amountCents,
      type,
      categoryId: suggestCategory(entry.description, type, categories, learned),
      include: true,
      note: null,
    };
    const skip = (note: string) => ({ ...row, include: false, note });

    if (imported.has(externalId)) return skip('Já importado antes');
    if (destination.kind === 'card' && type === 'income') {
      return skip(/pagamento|pgto/.test(text) ? 'Pagamento da fatura' : 'Crédito ou estorno no cartão');
    }
    if (destination.kind === 'account' && type === 'expense' && CARD_BILL.test(text)) {
      return skip('Pagamento de fatura: as compras do cartão já contam');
    }
    if (SAVINGS.test(text)) return skip('Aplicação ou resgate: registre em Investir');

    const twin = manual.find(
      (t) =>
        !used.has(t) &&
        t.type === type &&
        t.amount_cents === amountCents &&
        t.occurred_on >= addDays(entry.date, -3) &&
        t.occurred_on <= addDays(entry.date, 3),
    );
    if (twin) {
      used.add(twin);
      return skip('Parece já registrado');
    }
    return row;
  });
}

/** Linha da prévia -> lançamento para gravar. */
export function toInsert(row: ImportRow, destination: Destination) {
  return {
    type: row.type,
    amount_cents: row.amountCents,
    occurred_on: row.date,
    description: row.description,
    category_id: row.categoryId,
    account_id: destination.kind === 'account' ? destination.accountId : destination.paymentAccountId,
    credit_card_id: destination.kind === 'card' ? destination.cardId : null,
    external_id: row.externalId,
  };
}
