/**
 * Caixinhas e aplicações no Supabase (mesmo padrão de src/features/finance/api.ts).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { unwrap, unwrapRow } from '@/features/finance/api';
import type { Database, Investment, InvestmentMovement } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

type InvestmentInsert = Database['public']['Tables']['investments']['Insert'];
type MovementInsert = Database['public']['Tables']['investment_movements']['Insert'];

const keys = {
  investments: ['investments'] as const,
  movements: ['investment-movements'] as const,
};

/** Caixinhas e aplicações ativas, na ordem em que foram criadas. */
export function useInvestments() {
  return useQuery({
    queryKey: keys.investments,
    queryFn: async () =>
      unwrap(await supabase.from('investments').select('*').is('archived_at', null).order('created_at')),
  });
}

/** Todas as movimentações da pessoa (mais nova primeiro). São poucas: dá para trazer tudo e somar no app. */
export function useInvestmentMovements() {
  return useQuery({
    queryKey: keys.movements,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('investment_movements')
          .select('*')
          .order('occurred_on', { ascending: false })
          .order('created_at', { ascending: false }),
      ),
  });
}

/**
 * Cria ou edita uma caixinha/aplicação. Ao criar, `openingCents` > 0 registra
 * o que já havia lá (saldo inicial), sem contar como "guardado no mês".
 */
export function useSaveInvestment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      openingCents,
      ...values
    }: InvestmentInsert & { id?: string; openingCents?: number }): Promise<Investment> => {
      if (id) {
        return unwrapRow<Investment>(await supabase.from('investments').update(values).eq('id', id).select().single());
      }
      const created = unwrapRow<Investment>(await supabase.from('investments').insert(values).select().single());
      if (openingCents && openingCents > 0) {
        unwrap(
          await supabase
            .from('investment_movements')
            .insert({ investment_id: created.id, type: 'opening', amount_cents: openingCents }),
        );
      }
      return created;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.investments });
      queryClient.invalidateQueries({ queryKey: keys.movements });
    },
  });
}

/** Arquiva (some da lista e do total; o histórico continua no banco). */
export function useArchiveInvestment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      unwrap(await supabase.from('investments').update({ archived_at: new Date().toISOString() }).eq('id', id));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.investments }),
  });
}

/** Guardar, resgatar ou atualizar o valor (rendimento). */
export function useAddMovement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (movement: MovementInsert): Promise<InvestmentMovement> =>
      unwrapRow<InvestmentMovement>(await supabase.from('investment_movements').insert(movement).select().single()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.movements }),
  });
}

export function useDeleteMovement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      unwrap(await supabase.from('investment_movements').delete().eq('id', id));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.movements }),
  });
}
