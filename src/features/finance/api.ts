/**
 * Acesso aos dados do Supabase, com cache automático (TanStack Query).
 * As telas usam estes "hooks" e não falam com o banco diretamente.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { Database, RecurringRule, Transaction, UserSettings } from '@/lib/database.types';
import { todayISO } from '@/lib/dates';
import { supabase } from '@/lib/supabase';

type TransactionInsert = Database['public']['Tables']['transactions']['Insert'];
type RecurringRuleInsert = Database['public']['Tables']['recurring_rules']['Insert'];

export const queryKeys = {
  settings: ['settings'] as const,
  accounts: ['accounts'] as const,
  categories: ['categories'] as const,
  transactions: ['transactions'] as const,
  transactionsBetween: (from: string, to: string) => ['transactions', from, to] as const,
  transaction: (id: string) => ['transactions', 'one', id] as const,
  futureInstallments: (after: string) => ['transactions', 'future-installments', after] as const,
  recurringRules: ['recurring-rules'] as const,
};

/** O Supabase devolve { data, error }; aqui transformamos erro em exceção. */
function unwrap<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

/** Igual ao `unwrap`, mas para quando a linha TEM que existir. */
function unwrapRow<T>(result: { data: T | null; error: { message: string } | null }): T {
  const data = unwrap(result);
  if (data === null) throw new Error('Registro não encontrado.');
  return data;
}

/** Configurações e perfil. `enabled: false` evita buscar antes do login. */
export function useSettings({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.settings,
    enabled,
    queryFn: async () => unwrap(await supabase.from('user_settings').select('*').maybeSingle()),
  });
}

export function useAccounts() {
  return useQuery({
    queryKey: queryKeys.accounts,
    queryFn: async () =>
      unwrap(await supabase.from('accounts').select('*').is('archived_at', null).order('created_at')),
  });
}

export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: async () =>
      unwrap(await supabase.from('categories').select('*').is('archived_at', null).order('sort_order')),
  });
}

/** Lançamentos entre duas datas (inclusive), do mais novo para o mais antigo. */
export function useTransactionsBetween(from: string, to: string) {
  return useQuery({
    queryKey: queryKeys.transactionsBetween(from, to),
    queryFn: async () =>
      unwrap(
        await supabase
          .from('transactions')
          .select('*')
          .gte('occurred_on', from)
          .lte('occurred_on', to)
          .order('occurred_on', { ascending: false })
          .order('created_at', { ascending: false }),
      ),
  });
}

export function useTransaction(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.transaction(id ?? ''),
    enabled: Boolean(id),
    queryFn: async () => unwrap(await supabase.from('transactions').select('*').eq('id', id!).single()),
  });
}

/** Cria (sem id) ou atualiza (com id) um lançamento. */
export function useSaveTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...values }: TransactionInsert & { id?: string }): Promise<Transaction> => {
      if (id) return unwrapRow(await supabase.from('transactions').update(values).eq('id', id).select().single());
      return unwrapRow(await supabase.from('transactions').insert(values).select().single());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.transactions }),
  });
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      unwrap(await supabase.from('transactions').delete().eq('id', id));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.transactions }),
  });
}

export function useSaveBudget() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, cents }: { userId: string; cents: number | null }) => {
      unwrap(await supabase.from('user_settings').update({ monthly_budget_cents: cents }).eq('user_id', userId));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.settings }),
  });
}

export type ProfileInput = Pick<
  UserSettings,
  | 'display_name'
  | 'birth_date'
  | 'monthly_income_cents'
  | 'goals'
  | 'purchase_goal_name'
  | 'purchase_goal_cents'
  | 'monthly_budget_cents'
>;

/** Salva o perfil da tela "Vamos nos conhecer" e marca como concluído. */
export function useSaveProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, profile }: { userId: string; profile: ProfileInput }) => {
      unwrap(
        await supabase
          .from('user_settings')
          .update({ ...profile, onboarded_at: new Date().toISOString() })
          .eq('user_id', userId),
      );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.settings }),
  });
}

// ---------------------------------------------------------------------------
// Contas fixas e parcelas
// ---------------------------------------------------------------------------

export function useRecurringRules() {
  return useQuery({
    queryKey: queryKeys.recurringRules,
    queryFn: async () =>
      unwrap(await supabase.from('recurring_rules').select('*').order('day_of_month').order('created_at')),
  });
}

/** Parcelas com data depois de `after` (usado pelas dicas sobre dívidas futuras). */
export function useFutureInstallments(after: string) {
  return useQuery({
    queryKey: queryKeys.futureInstallments(after),
    queryFn: async () =>
      unwrap(
        await supabase
          .from('transactions')
          .select('amount_cents, occurred_on, installment_group_id')
          .not('installment_group_id', 'is', null)
          .gt('occurred_on', after),
      ),
  });
}

/** Lança no banco as contas fixas que já venceram. O app chama ao abrir. */
export function useMaterializeRecurring() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => unwrap(await supabase.rpc('materialize_recurring', { p_today: todayISO() })),
    onSuccess: (inserted) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.recurringRules });
      if ((inserted ?? 0) > 0) queryClient.invalidateQueries({ queryKey: queryKeys.transactions });
    },
  });
}

/** Cria uma conta fixa e já lança o mês atual, se a data for hoje ou antes. */
export function useCreateRecurringRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (rule: RecurringRuleInsert): Promise<RecurringRule> => {
      const created = unwrapRow<RecurringRule>(await supabase.from('recurring_rules').insert(rule).select().single());
      unwrap(await supabase.rpc('materialize_recurring', { p_today: todayISO() }));
      return created;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.recurringRules });
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions });
    },
  });
}

/** "Parar de repetir": a conta fixa deixa de lançar a partir de hoje (o histórico fica). */
export function useStopRecurringRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      unwrap(await supabase.from('recurring_rules').update({ ends_on: todayISO() }).eq('id', id));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.recurringRules }),
  });
}

/** Cria todas as parcelas de uma compra de uma vez (ou todas, ou nenhuma). */
export function useCreateInstallments() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (rows: TransactionInsert[]) => {
      unwrap(await supabase.from('transactions').insert(rows));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.transactions }),
  });
}

/** Apaga todas as parcelas de uma compra. */
export function useDeleteInstallmentGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (groupId: string) => {
      unwrap(await supabase.from('transactions').delete().eq('installment_group_id', groupId));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.transactions }),
  });
}

/** Traduz os erros mais comuns do Supabase para mensagens que dizem o que fazer. */
export function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/invalid login credentials/i.test(message)) return 'E-mail ou senha incorretos.';
  if (/user already registered/i.test(message)) return 'Já existe uma conta com este e-mail. Tente entrar.';
  if (/email not confirmed/i.test(message)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.';
  if (/password should be at least/i.test(message)) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/rate limit|too many/i.test(message)) return 'Muitas tentativas seguidas. Espere um minuto e tente de novo.';
  if (/network|fetch/i.test(message)) return 'Sem conexão com o servidor. Confira sua internet e tente de novo.';
  return 'Algo deu errado. Tente de novo em instantes.';
}
