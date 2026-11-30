import type { GoalId } from '@/lib/database.types';

/**
 * Objetivos que a pessoa pode escolher no perfil.
 * Os ids batem com a lista permitida no banco (migração do perfil).
 */
export const GOALS: { id: GoalId; label: string }[] = [
  { id: 'control', label: 'Saber para onde vai meu dinheiro' },
  { id: 'save_monthly', label: 'Gastar menos e sobrar mais no fim do mês' },
  { id: 'emergency_fund', label: 'Montar uma reserva para imprevistos' },
  { id: 'buy_something', label: 'Juntar dinheiro para comprar algo' },
  { id: 'get_out_of_debt', label: 'Sair das dívidas' },
  { id: 'organize_home', label: 'Organizar as contas da casa' },
  { id: 'start_investing', label: 'Começar a investir' },
];

/** Orçamento sugerido: 80% da renda para gastar, 20% para os objetivos (arredondado a R$ 10). */
export function suggestedBudgetCents(incomeCents: number): number {
  return Math.round((incomeCents * 0.8) / 1000) * 1000;
}
