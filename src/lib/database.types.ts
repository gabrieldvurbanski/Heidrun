/**
 * Tipos das tabelas do banco (espelham supabase/migrations/*.sql).
 * Se mudar uma tabela, atualize aqui também.
 * (No futuro dá para gerar automaticamente com `supabase gen types`.)
 */

export type TransactionType = 'expense' | 'income';
export type AccountKind = 'checking' | 'cash' | 'savings' | 'credit' | 'investment';
export type BudgetGroup = 'essential' | 'lifestyle' | 'savings';

type Table<Row, Required extends keyof Row> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Required>;
  Update: Partial<Row>;
  Relationships: [];
};

export type GoalId =
  | 'control'
  | 'save_monthly'
  | 'emergency_fund'
  | 'buy_something'
  | 'get_out_of_debt'
  | 'organize_home'
  | 'start_investing';

/** Configurações + perfil da pessoa (uma linha por usuário). */
export type UserSettings = {
  user_id: string;
  monthly_budget_cents: number | null;
  display_name: string | null;
  birth_date: string | null; // 'AAAA-MM-DD'
  monthly_income_cents: number | null;
  goals: GoalId[];
  purchase_goal_name: string | null;
  purchase_goal_cents: number | null;
  /** Vazio = ainda não passou pela tela "Vamos nos conhecer". */
  onboarded_at: string | null;
  /** Quando autorizou enviar o resumo dos números para o assistente de IA (vazio = não autorizou). */
  ai_consent_at: string | null;
  updated_at: string;
};

/** Perguntas feitas ao assistente de IA em cada dia (só leitura no app). */
export type AiUsage = { user_id: string; day: string; count: number };

export type Account = {
  id: string;
  user_id: string;
  name: string;
  kind: AccountKind;
  initial_balance_cents: number;
  archived_at: string | null;
  created_at: string;
};

export type Category = {
  id: string;
  user_id: string;
  name: string;
  type: TransactionType;
  budget_group: BudgetGroup | null;
  icon: string;
  sort_order: number;
  /** Limite de gasto por mês nesta categoria (só categorias de gasto). null = sem limite. */
  monthly_limit_cents: number | null;
  archived_at: string | null;
  created_at: string;
};

export type Transaction = {
  id: string;
  user_id: string;
  type: TransactionType;
  amount_cents: number;
  occurred_on: string; // 'AAAA-MM-DD'
  description: string | null;
  account_id: string;
  category_id: string | null;
  /** Cartão usado (só em gastos). */
  credit_card_id: string | null;
  /**
   * Quando o dinheiro sai de fato. Sem cartão = occurred_on; com cartão = vencimento da fatura.
   * Calculado pelo banco. Orçamento, painel e dicas usam ESTA data.
   */
  charged_on: string;
  /** Veio de uma conta fixa (lançado automaticamente). */
  recurring_rule_id: string | null;
  /** Parcela de uma compra parcelada: grupo, número (1..N) e total de parcelas. */
  installment_group_id: string | null;
  installment_number: number | null;
  installment_count: number | null;
  /** Veio de um extrato importado: o código dele no extrato (evita importar duas vezes). */
  external_id: string | null;
  created_at: string;
  updated_at: string;
};

/** Conta fixa: "todo mês, no dia X, lançar Y". */
export type RecurringRule = {
  id: string;
  user_id: string;
  type: TransactionType;
  amount_cents: number;
  description: string;
  account_id: string;
  category_id: string | null;
  /** Cartão (ex.: assinatura cobrada no cartão). */
  credit_card_id: string | null;
  /** Dia fixo do mês... */
  day_of_month: number | null;
  /** ...ou N-ésimo dia útil (exatamente um dos dois). */
  business_day: number | null;
  starts_on: string;
  /** Vazio = repete para sempre. */
  ends_on: string | null;
  /** Até que data já foi lançada automaticamente. */
  generated_through: string | null;
  created_at: string;
};

/** Cartão de crédito: a compra é cobrada no vencimento da fatura. */
export type InvestmentKind = 'caixinha' | 'poupanca' | 'cdb' | 'tesouro' | 'fundos' | 'acoes' | 'cripto' | 'outro';

/** Caixinha (dinheiro guardado por objetivo) ou aplicação (poupança, CDB, Tesouro...). */
export type Investment = {
  id: string;
  user_id: string;
  name: string;
  kind: InvestmentKind;
  target_cents: number | null;
  target_date: string | null; // 'AAAA-MM-DD'
  archived_at: string | null;
  created_at: string;
};

/**
 * opening = saldo inicial (+) · deposit = guardei (+) · withdraw = resgatei (−)
 * · adjust = rendeu (+) ou desvalorizou (−).
 */
export type InvestmentMovementType = 'opening' | 'deposit' | 'withdraw' | 'adjust';

export type InvestmentMovement = {
  id: string;
  user_id: string;
  investment_id: string;
  type: InvestmentMovementType;
  amount_cents: number;
  occurred_on: string; // 'AAAA-MM-DD'
  note: string | null;
  created_at: string;
};

export type CreditCard = {
  id: string;
  user_id: string;
  name: string;
  closing_day: number;
  due_day: number;
  limit_cents: number | null;
  payment_account_id: string;
  archived_at: string | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      user_settings: Table<UserSettings, never>;
      accounts: Table<Account, 'name'>;
      categories: Table<Category, 'name' | 'type'>;
      transactions: Table<Transaction, 'type' | 'amount_cents' | 'account_id'>;
      recurring_rules: Table<RecurringRule, 'type' | 'amount_cents' | 'description' | 'account_id' | 'starts_on'>;
      credit_cards: Table<CreditCard, 'name' | 'closing_day' | 'due_day' | 'payment_account_id'>;
      investments: Table<Investment, 'name' | 'kind'>;
      investment_movements: Table<InvestmentMovement, 'investment_id' | 'type' | 'amount_cents'>;
      ai_usage: Table<AiUsage, 'day'>;
    };
    Views: { [_ in never]: never };
    Functions: {
      /** Lança as contas fixas que já venceram (até `p_today`). Devolve quantas lançou. */
      materialize_recurring: { Args: { p_today: string }; Returns: number };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
