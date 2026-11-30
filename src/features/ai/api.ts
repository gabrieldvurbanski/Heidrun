/**
 * Conversa com o assistente de IA, sempre pela função "dicas-ia" do Supabase
 * (o app nunca fala com a IA direto e nunca vê a chave).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FunctionsHttpError } from '@supabase/supabase-js';

import { queryKeys, unwrap } from '@/features/finance/api';
import { todayISO } from '@/lib/dates';
import { supabase } from '@/lib/supabase';
import type { AiSummary } from './summary';

/** Mesmo limite da função (só para mostrar "restam N perguntas"; quem garante é o servidor). */
export const AI_DAILY_LIMIT = 20;

export type ChatMessage = { role: 'user' | 'assistant'; content: string };
type AskBody = { mode: 'chat'; summary: AiSummary; messages: ChatMessage[] } | { mode: 'analise'; summary: AiSummary };
export type AskResult = { reply: string; remaining: number };

/** Erro com a mensagem amigável que a função devolveu (ex.: limite do dia). */
export class AssistantError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
  }
}

async function ask(body: AskBody): Promise<AskResult> {
  const { data, error } = await supabase.functions.invoke<AskResult>('dicas-ia', { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const payload = await error.context.json().catch(() => null);
      if (payload?.message) throw new AssistantError(payload.message, payload.error ?? 'server');
      if (error.context.status === 404) {
        throw new AssistantError('O assistente ainda não foi publicado no Supabase.', 'missing');
      }
    }
    throw new AssistantError('Sem conexão com o assistente. Confira sua internet e tente de novo.', 'network');
  }
  if (!data?.reply) throw new AssistantError('O assistente não respondeu. Tente de novo.', 'server');
  return data;
}

export function useAskAssistant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ask,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['ai-usage'] }),
  });
}

/** Quantas perguntas já foram feitas hoje. */
export function useAiUsageToday() {
  const day = todayISO();
  return useQuery({
    queryKey: ['ai-usage', day],
    queryFn: async () => {
      const rows = unwrap(await supabase.from('ai_usage').select('count').eq('day', day));
      return rows?.[0]?.count ?? 0;
    },
  });
}

/** Autoriza (true) ou revoga (false) o envio do resumo para a IA. */
export function useSetAiConsent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, allowed }: { userId: string; allowed: boolean }) => {
      unwrap(
        await supabase
          .from('user_settings')
          .update({ ai_consent_at: allowed ? new Date().toISOString() : null })
          .eq('user_id', userId),
      );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.settings }),
  });
}
