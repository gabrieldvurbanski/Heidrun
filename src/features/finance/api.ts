/**
 * Acesso aos dados do Supabase, com cache automático (TanStack Query).
 * As telas usam estes "hooks" e não falam com o banco diretamente.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { CreditCard, Database, RecurringRule, Transaction, UserSettings } from '@/lib/database.types';
import { todayISO } from '@/lib/dates';
import { queryClient } from '@/lib/query-client';
import { supabase } from '@/lib/supabase';

type TransactionInsert = Database['public']['Tables']['transactions']['Insert'];
type RecurringRuleInsert = Database['public']['Tables']['recurring_rules']['Insert'];
type CreditCardInsert = Database['public']['Tables']['credit_cards']['Insert'];

export const queryKeys = {
  settings: ['settings'] as const,
  accounts: ['accounts'] as const,
  categories: ['categories'] as const,
  transactions: ['transactions'] as const,
  transactionsBetween: (from: string, to: string) => ['transactions', from, to] as const,
  transaction: (id: string) => ['transactions', 'one', id] as const,
  futureCharges: (after: string) => ['transactions', 'future-charges', after] as const,
  cards: ['credit-cards'] as const,
  openCardCharges: (from: string) => ['transactions', 'open-card-charges', from] as const,
  recurringRules: ['recurring-rules'] as const,
};

/** O Supabase devolve { data, error }; aqui transformamos erro em exceção. */
export function unwrap<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

/** Igual ao `unwrap`, mas para quando a linha TEM que existir. */
export function unwrapRow<T>(result: { data: T | null; error: { message: string } | null }): T {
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

/**
 * Lançamentos COBRADOS entre duas datas (inclusive), do mais novo para o mais antigo.
 * Usa a data de cobrança: compra no cartão aparece no mês da fatura.
 */
export function useTransactionsBetween(from: string, to: string) {
  return useQuery({
    queryKey: queryKeys.transactionsBetween(from, to),
    queryFn: async () =>
      unwrap(
        await supabase
          .from('transactions')
          .select('*')
          .gte('charged_on', from)
          .lte('charged_on', to)
          .order('charged_on', { ascending: false })
          .order('occurred_on', { ascending: false })
          .order('created_at', { ascending: false }),
      ),
  });
}

/**
 * Lançamentos pela DATA DA COMPRA (occurred_on), não pela data de cobrança.
 * É o que o modo simples usa: no cartão, o gasto conta no dia em que ela comprou.
 */
export function useTransactionsByPurchase(from: string, to: string) {
  return useQuery({
    queryKey: [...queryKeys.transactions, 'purchase', from, to],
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

/**
 * "Desfazer" de um lançamento recém-criado (chamado pelo aviso, depois que o formulário já fechou,
 * por isso não é um hook). Apaga e atualiza as telas.
 */
export async function undoCreatedTransaction(id: string) {
  unwrap(await supabase.from('transactions').delete().eq('id', id));
  await queryClient.invalidateQueries({ queryKey: queryKeys.transactions });
}

// ---------------------------------------------------------------------------
// Importar extrato
// ---------------------------------------------------------------------------

const IMPORT_CHUNK = 200;

/** Lançamentos já registrados num período (pela data da compra), para achar repetidos na importação. */
export function useTransactionsForImport(from: string | null, to: string | null) {
  return useQuery({
    queryKey: [...queryKeys.transactions, 'import', from, to],
    enabled: Boolean(from && to),
    queryFn: async () =>
      unwrap(
        await supabase
          .from('transactions')
          .select('type, amount_cents, occurred_on, description, category_id, account_id, credit_card_id, external_id')
          .gte('occurred_on', from!)
          .lte('occurred_on', to!),
      ),
  });
}

/**
 * Grava os lançamentos importados, em blocos. Se algum já existe (mesmo external_id), o banco
 * simplesmente pula: importar o mesmo extrato duas vezes não duplica. Devolve os ids criados.
 */
export function useImportTransactions() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (rows: TransactionInsert[]): Promise<string[]> => {
      const ids: string[] = [];
      for (let i = 0; i < rows.length; i += IMPORT_CHUNK) {
        const created = unwrap(
          await supabase
            .from('transactions')
            .upsert(rows.slice(i, i + IMPORT_CHUNK), { onConflict: 'user_id,external_id', ignoreDuplicates: true })
            .select('id'),
        );
        ids.push(...(created ?? []).map((row) => row.id));
      }
      return ids;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.transactions }),
  });
}

/** "Desfazer" da importação (chamado pelo aviso, fora da tela). */
export async function undoImport(ids: string[]) {
  for (let i = 0; i < ids.length; i += IMPORT_CHUNK) {
    unwrap(await supabase.from('transactions').delete().in('id', ids.slice(i, i + IMPORT_CHUNK)));
  }
  await queryClient.invalidateQueries({ queryKey: queryKeys.transactions });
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

/** Define (ou tira, com null) o limite mensal de uma categoria de gasto. */
export function useSaveCategoryLimit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ categoryId, cents }: { categoryId: string; cents: number | null }) => {
      unwrap(await supabase.from('categories').update({ monthly_limit_cents: cents }).eq('id', categoryId));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.categories }),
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

/** Gastos que serão cobrados depois de `after` (parcelas, compras no cartão): para "próximo mês" e dicas. */
export function useFutureCharges(after: string) {
  return useQuery({
    queryKey: queryKeys.futureCharges(after),
    queryFn: async () =>
      unwrap(
        await supabase
          .from('transactions')
          .select('amount_cents, charged_on, installment_group_id, credit_card_id')
          .eq('type', 'expense')
          .gt('charged_on', after),
      ),
  });
}

// ---------------------------------------------------------------------------
// Cartões de crédito
// ---------------------------------------------------------------------------

/** Cartões ativos (os arquivados ficam de fora). */
export function useCreditCards() {
  return useQuery({
    queryKey: queryKeys.cards,
    queryFn: async () =>
      unwrap(await supabase.from('credit_cards').select('*').is('archived_at', null).order('created_at')),
  });
}

/** Compras no cartão ainda não pagas (cobrança de `from` em diante): faturas abertas e limite usado. */
export function useOpenCardCharges(from: string) {
  return useQuery({
    queryKey: queryKeys.openCardCharges(from),
    queryFn: async () =>
      unwrap(
        await supabase
          .from('transactions')
          .select('amount_cents, charged_on, credit_card_id')
          .not('credit_card_id', 'is', null)
          .gte('charged_on', from),
      ),
  });
}

/** Cria (sem id) ou edita (com id) um cartão. */
export function useSaveCreditCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...values }: CreditCardInsert & { id?: string }): Promise<CreditCard> => {
      if (id) return unwrapRow<CreditCard>(await supabase.from('credit_cards').update(values).eq('id', id).select().single());
      return unwrapRow<CreditCard>(await supabase.from('credit_cards').insert(values).select().single());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.cards });
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions });
    },
  });
}

/** Arquiva o cartão: some das listas, mas as compras antigas continuam no histórico. */
export function useArchiveCreditCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      unwrap(await supabase.from('credit_cards').update({ archived_at: new Date().toISOString() }).eq('id', id));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.cards }),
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
  if (/limite de 7 cartões/i.test(message)) return 'Você já tem 7 cartões. Arquive um para cadastrar outro.';
  if (/resgate maior que o saldo/i.test(message)) return 'O resgate é maior que o saldo guardado aí.';
  if (/não pode ficar negativo/i.test(message)) return 'O valor atual não pode ser negativo.';
  if (/deixaria o saldo negativo/i.test(message)) return 'Não dá para apagar: o saldo ficaria negativo. Apague antes o resgate.';
  if (/external_id/i.test(message)) return 'Falta rodar no Supabase o SQL da importação de extrato (20261201220000_importar_extrato.sql).';
  if (/monthly_limit_cents/i.test(message)) return 'Falta rodar no Supabase o SQL dos limites por categoria (20261201200000_limites_categoria.sql).';
  return 'Algo deu errado. Tente de novo em instantes.';
}
