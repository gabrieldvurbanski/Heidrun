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
  updated_at: string;
};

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
  created_at: string;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      user_settings: Table<UserSettings, never>;
      accounts: Table<Account, 'name'>;
      categories: Table<Category, 'name' | 'type'>;
      transactions: Table<Transaction, 'type' | 'amount_cents' | 'account_id'>;
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
