/**
 * AÇÕES DA HEIDI: ela PROPÕE, o app CONFERE, a pessoa CONFIRMA.
 *
 * A IA devolve um pedido como { name: 'registrar_lancamento', input: {...} }. Aqui ele é conferido
 * contra os dados reais da pessoa (a categoria existe? a data é válida? o valor faz sentido?) e vira:
 *  - um cartão para a pessoa ler (título + campos), e
 *  - o "plano" exato do que será salvo se ela tocar em Confirmar.
 * Função PURA (sem tela, sem banco), testada em actions.test.ts. Nada aqui grava no banco.
 */
import type { Account, Category, CreditCard, Investment, TransactionType } from '@/lib/database.types';
import { addDays, formatBRDate, parseISODate, toISODate } from '@/lib/dates';
import { formatBRL } from '@/lib/money';

/** Uma ação como veio da função "dicas-ia". */
export type RawAction = { id: string; name: string; input: unknown };

/** O que o app vai gravar, exatamente, se a pessoa confirmar. */
export type ActionPlan =
  | {
      kind: 'transaction';
      insert: {
        type: TransactionType;
        amount_cents: number;
        occurred_on: string;
        category_id: string;
        description: string | null;
        account_id: string;
        credit_card_id: string | null;
      };
    }
  | {
      kind: 'create-investment';
      insert: { name: string; kind: 'caixinha'; target_cents: number | null; target_date: string | null };
      openingCents: number;
    }
  | {
      kind: 'deposit';
      insert: { investment_id: string; type: 'deposit'; amount_cents: number; occurred_on: string };
      /** Nome da caixinha, se este depósito faz ela bater a meta (para a Heidi comemorar). */
      reachesGoal: string | null;
    }
  | { kind: 'budget'; cents: number };

export type ActionField = { label: string; value: string };

export type ResolvedAction =
  | { ok: true; title: string; fields: ActionField[]; plan: ActionPlan }
  | { ok: false; title: string; reason: string };

export type ActionContext = {
  today: string;
  categories: Pick<Category, 'id' | 'name' | 'type'>[];
  accounts: Pick<Account, 'id' | 'name'>[];
  cards: Pick<CreditCard, 'id' | 'name' | 'payment_account_id'>[];
  investments: Pick<Investment, 'id' | 'name' | 'target_cents'>[];
  /** Saldo atual de cada caixinha/aplicação, em centavos. */
  balances: Map<string, number>;
  budgetCents: number | null;
};

const MAX_CENTS = 100_000_000; // R$ 1 milhão: acima disso, quase certamente é um erro de leitura
const OLDEST_DAYS = 366;

const TITLES: Record<string, string> = {
  registrar_lancamento: 'Registrar lançamento',
  criar_caixinha: 'Criar caixinha',
  guardar_na_caixinha: 'Guardar na caixinha',
  ajustar_orcamento: 'Ajustar orçamento',
};

/** Compara nomes sem ligar para maiúsculas, acentos e espaços nas pontas: "Saúde " = "saude". */
export function sameName(a: string, b: string): boolean {
  const normalize = (text: string) =>
    text
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .trim()
      .toLowerCase();
  return normalize(a) === normalize(b);
}

/** Reais (número da IA) -> centavos. null se não for um valor válido. */
function toCents(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const cents = Math.round(value * 100);
  return cents > 0 && cents <= MAX_CENTS ? cents : null;
}

/** 'AAAA-MM-DD' que existe de verdade no calendário (recusa 31/02, por exemplo). */
function isRealDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && toISODate(parseISODate(value)) === value;
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().slice(0, max);
  return trimmed || null;
}

/** Confere a ação proposta pela IA e monta o cartão + o plano do que será salvo. */
export function resolveAction(action: RawAction, ctx: ActionContext): ResolvedAction {
  const title = TITLES[action.name] ?? 'Ação';
  const input = (action.input && typeof action.input === 'object' ? action.input : {}) as Record<string, unknown>;
  const fail = (reason: string): ResolvedAction => ({ ok: false, title, reason });

  switch (action.name) {
    case 'registrar_lancamento': {
      const type: TransactionType | null = input.tipo === 'gasto' ? 'expense' : input.tipo === 'entrada' ? 'income' : null;
      if (!type) return fail('Não entendi se é um gasto ou uma entrada.');
      const label = type === 'expense' ? 'Registrar gasto' : 'Registrar entrada';
      const failAs = (reason: string): ResolvedAction => ({ ok: false, title: label, reason });

      const cents = toCents(input.valor);
      if (!cents) return failAs('O valor precisa ser maior que zero.');
      if (!isRealDate(input.data)) return failAs('A data não é válida.');
      if (input.data > ctx.today) return failAs('A data está no futuro. Para lançar algo agendado, use o botão +.');
      if (input.data < addDays(ctx.today, -OLDEST_DAYS)) return failAs('A data é de mais de um ano atrás.');

      const categoryName = typeof input.categoria === 'string' ? input.categoria : '';
      const category = ctx.categories.find((c) => c.type === type && sameName(c.name, categoryName));
      if (!category) return failAs(`Não achei a categoria "${categoryName}". Registre pelo botão + para escolher outra.`);

      // Pagar com: um cartão (só para gasto), uma conta, ou a conta principal.
      const payWith = text(input.pagar_com, 60);
      const card = payWith ? ctx.cards.find((c) => sameName(c.name, payWith)) : undefined;
      const account = card ? undefined : payWith ? ctx.accounts.find((a) => sameName(a.name, payWith)) : ctx.accounts[0];
      if (card && type === 'income') return failAs('Entrada não pode ir para um cartão de crédito.');
      if (!card && !account) {
        return failAs(payWith ? `Não achei a conta ou cartão "${payWith}".` : 'Cadastre uma conta antes de registrar.');
      }

      const description = text(input.descricao, 80);
      const payLabel = card ? `${card.name} (cartão)` : account!.name;
      return {
        ok: true,
        title: label,
        fields: [
          { label: 'Valor', value: formatBRL(cents) },
          { label: 'Categoria', value: category.name },
          { label: 'Data', value: formatBRDate(input.data) },
          { label: type === 'expense' ? 'Pagar com' : 'Entrou em', value: payLabel },
          ...(description ? [{ label: 'Descrição', value: description }] : []),
        ],
        plan: {
          kind: 'transaction',
          insert: {
            type,
            amount_cents: cents,
            occurred_on: input.data,
            category_id: category.id,
            description,
            account_id: card ? card.payment_account_id : account!.id,
            credit_card_id: card?.id ?? null,
          },
        },
      };
    }

    case 'criar_caixinha': {
      const name = text(input.nome, 40);
      if (!name) return fail('Faltou o nome da caixinha.');
      if (ctx.investments.some((inv) => sameName(inv.name, name))) {
        return fail(`Você já tem uma caixinha chamada "${name}".`);
      }
      const target = input.meta === null || input.meta === undefined ? null : toCents(input.meta);
      if (input.meta !== null && input.meta !== undefined && !target) return fail('A meta precisa ser maior que zero.');
      const deadline = input.prazo === null || input.prazo === undefined ? null : input.prazo;
      if (deadline !== null && (!isRealDate(deadline) || deadline <= ctx.today)) return fail('O prazo precisa ser uma data futura.');
      const opening = input.valor_inicial === null || input.valor_inicial === undefined ? 0 : toCents(input.valor_inicial);
      if (opening === null) return fail('O valor que você já tem guardado não é válido.');

      return {
        ok: true,
        title,
        fields: [
          { label: 'Nome', value: name },
          { label: 'Meta', value: target ? formatBRL(target) : 'sem meta' },
          ...(deadline ? [{ label: 'Prazo', value: formatBRDate(deadline) }] : []),
          ...(opening ? [{ label: 'Já tem guardado', value: formatBRL(opening) }] : []),
        ],
        plan: {
          kind: 'create-investment',
          insert: { name, kind: 'caixinha', target_cents: target, target_date: deadline },
          openingCents: opening,
        },
      };
    }

    case 'guardar_na_caixinha': {
      const name = typeof input.caixinha === 'string' ? input.caixinha : '';
      const investment = ctx.investments.find((inv) => sameName(inv.name, name));
      if (!investment) return fail(`Não achei a caixinha "${name}". Peça para a Heidi criar uma.`);
      const cents = toCents(input.valor);
      if (!cents) return fail('O valor precisa ser maior que zero.');
      const balance = ctx.balances.get(investment.id) ?? 0;
      const target = investment.target_cents ?? 0;
      const reachesGoal = target > 0 && balance < target && balance + cents >= target ? investment.name : null;

      return {
        ok: true,
        title,
        fields: [
          { label: 'Caixinha', value: investment.name },
          { label: 'Valor', value: formatBRL(cents) },
          { label: 'Saldo depois', value: formatBRL(balance + cents) },
        ],
        plan: {
          kind: 'deposit',
          insert: { investment_id: investment.id, type: 'deposit', amount_cents: cents, occurred_on: ctx.today },
          reachesGoal,
        },
      };
    }

    case 'ajustar_orcamento': {
      const cents = toCents(input.valor);
      if (!cents) return fail('O orçamento precisa ser maior que zero.');
      return {
        ok: true,
        title,
        fields: [
          { label: 'Novo orçamento do mês', value: formatBRL(cents) },
          { label: 'Antes', value: ctx.budgetCents ? formatBRL(ctx.budgetCents) : 'sem orçamento' },
        ],
        plan: { kind: 'budget', cents },
      };
    }

    default:
      return fail('Essa ação o app ainda não sabe fazer.');
  }
}

export type ActionStatus = 'pending' | 'running' | 'done' | 'cancelled' | 'failed' | 'invalid';

const STATUS_FOR_AI: Record<ActionStatus, string> = {
  pending: 'aguardando a pessoa confirmar',
  running: 'aguardando a pessoa confirmar',
  done: 'confirmada e salva',
  cancelled: 'cancelada pela pessoa',
  failed: 'deu erro ao salvar',
  invalid: 'recusada pelo app',
};

/** Linha que vai no histórico da conversa, para a Heidi saber o que aconteceu com a proposta. */
export function historyNote(resolved: ResolvedAction, status: ActionStatus): string {
  const detail = resolved.ok ? resolved.fields.map((f) => `${f.label}: ${f.value}`).join(', ') : resolved.reason;
  return `[Ação proposta: ${resolved.title} (${detail}) | ${STATUS_FOR_AI[status]}]`;
}
