import type {
  Category,
  CreditCard,
  Investment,
  InvestmentMovement,
  RecurringRule,
  Transaction,
  UserSettings,
} from '@/lib/database.types';
import type { Source } from './references';

/**
 * alert = perigo/atenção (aparece primeiro)
 * tip   = oportunidade ou orientação
 * win   = está indo bem (reforço positivo)
 */
export type InsightKind = 'alert' | 'tip' | 'win';

export type Insight = {
  id: string;
  kind: InsightKind;
  title: string;
  body: string;
  priority: number;
  /** O "por quê": o conceito por trás da dica (aparece ao tocar em "Por quê?"). */
  why?: string;
  /** De onde veio a regra ou o número. */
  source?: Source;
  /** Próximo passo dentro do app (ex.: abrir Investimentos). */
  action?: { label: string; href: string };
};

export type Movement = Pick<
  Transaction,
  'type' | 'amount_cents' | 'charged_on' | 'category_id' | 'description' | 'recurring_rule_id' | 'installment_group_id' | 'credit_card_id'
>;

export type InsightInput = {
  today: string;
  profile: Pick<
    UserSettings,
    'monthly_income_cents' | 'monthly_budget_cents' | 'goals' | 'purchase_goal_name' | 'purchase_goal_cents'
  >;
  /** Lançamentos dos últimos meses até o fim do mês atual (pode incluir datas futuras do mês). */
  transactions: Movement[];
  /** Gastos cobrados DEPOIS deste mês (parcelas e faturas de cartão). */
  futureInstallments: (Pick<Transaction, 'amount_cents' | 'charged_on' | 'installment_group_id'> &
    Partial<Pick<Transaction, 'credit_card_id'>>)[];
  /** Categorias (com o limite mensal, se a pessoa definiu um). */
  categories: (Pick<Category, 'id' | 'name' | 'budget_group'> & Partial<Pick<Category, 'type' | 'monthly_limit_cents'>>)[];
  rules: Pick<
    RecurringRule,
    'id' | 'type' | 'amount_cents' | 'description' | 'day_of_month' | 'business_day' | 'credit_card_id' | 'starts_on' | 'ends_on' | 'generated_through'
  >[];
  /** Cartões (fechamento, vencimento e limite). */
  cards?: (Pick<CreditCard, 'id' | 'closing_day' | 'due_day'> & Partial<Pick<CreditCard, 'name' | 'limit_cents'>>)[];
  /** Caixinhas e aplicações ativas. */
  investments?: Pick<Investment, 'id' | 'name' | 'kind' | 'target_cents' | 'target_date' | 'created_at'>[];
  /** Todas as movimentações das caixinhas/aplicações. */
  investmentMovements?: Pick<InvestmentMovement, 'investment_id' | 'type' | 'amount_cents' | 'occurred_on'>[];
};
