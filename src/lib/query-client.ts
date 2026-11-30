import { QueryClient } from '@tanstack/react-query';

/**
 * Cache dos dados do Supabase: reaproveita respostas por 30s e tenta de novo 1 vez se falhar.
 * Fica num arquivo próprio para ações fora das telas (ex.: "Desfazer" de um aviso) poderem atualizar os dados.
 */
export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});
