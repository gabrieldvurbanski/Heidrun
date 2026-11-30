import { describe, expect, it } from 'vitest';

import { buildTipsPlan } from '@/features/insights/engine';
import type { InsightInput } from '@/features/insights/types';
import { buildAiSummary } from './summary';

const tx = (amount: number, date: string, category: string | null, extra: Partial<InsightInput['transactions'][0]> = {}) => ({
  type: 'expense' as const, amount_cents: amount, charged_on: date, category_id: category,
  description: 'Farmácia São João perto de casa', // descrição pessoal: NÃO pode ir para a IA
  recurring_rule_id: null, installment_group_id: null, credit_card_id: null, ...extra,
});

const input: InsightInput = {
  today: '2026-11-18',
  profile: { monthly_income_cents: 500000, monthly_budget_cents: 400000, goals: ['emergency_fund'], purchase_goal_name: null, purchase_goal_cents: null },
  transactions: [
    ...['2026-08', '2026-09', '2026-10'].map((m) => tx(250000, `${m}-05`, 'moradia')),
    tx(120050, '2026-11-05', 'moradia'),
    tx(30000, '2026-11-10', 'mercado', { credit_card_id: 'nu' }),
  ],
  futureInstallments: [{ amount_cents: 45000, charged_on: '2026-12-05', installment_group_id: 'g', credit_card_id: 'nu' }],
  categories: [
    { id: 'moradia', name: 'Moradia', budget_group: 'essential' },
    { id: 'mercado', name: 'Mercado', budget_group: 'essential' },
  ],
  rules: [],
  cards: [{ id: 'nu', name: 'Nubank', closing_day: 25, due_day: 5, limit_cents: 300000 }],
  investments: [{ id: 'r', name: 'Reserva de emergência', kind: 'caixinha', target_cents: null, target_date: null, created_at: '2026-01-01T00:00:00Z' }],
  investmentMovements: [{ investment_id: 'r', type: 'deposit', amount_cents: 500000, occurred_on: '2026-10-05' }],
};

describe('resumo enviado para a IA', () => {
  const summary = buildAiSummary(input, buildTipsPlan(input));
  const sent = JSON.stringify(summary);

  it('não leva descrições de lançamentos; leva o nome do cartão (a pessoa autoriza isso)', () => {
    expect(sent).not.toContain('Farmácia');
    expect(summary.cartoes[0].cartao).toBe('Nubank');
    expect(summary.nomes_para_acoes).toBeNull(); // sem os nomes, não há lista para ações
  });

  it('com os nomes, monta a lista que a Heidi usa para propor ações', () => {
    const names = {
      categories: [
        { name: 'Mercado', type: 'expense' as const },
        { name: 'Salário', type: 'income' as const },
      ],
      accounts: [{ name: 'Conta corrente' }],
      cards: [{ name: 'Nubank' }],
    };
    expect(buildAiSummary(input, buildTipsPlan(input), names).nomes_para_acoes).toEqual({
      categorias_de_gasto: ['Mercado'],
      categorias_de_entrada: ['Salário'],
      contas: ['Conta corrente'],
      cartoes: ['Nubank'],
      caixinhas: ['Reserva de emergência'],
    });
  });

  it('leva os números em reais, com as categorias e a etapa', () => {
    expect(summary.renda_mensal).toBe(5000);
    expect(summary.mes_atual.gasto_ate_hoje).toBe(1500.5);
    expect(summary.gastos_por_categoria[0]).toEqual({ categoria: 'Moradia', no_mes: 1200.5, media_3_meses: 2500, limite_mensal: null });
    expect(summary.etapa.numero).toBe(buildTipsPlan(input).stage.step);
    expect(summary.objetivos_do_perfil).toEqual(['Montar uma reserva para imprevistos']);
  });

  it('leva a reserva em meses de gastos essenciais e as referências de mercado com data', () => {
    expect(summary.patrimonio.reserva_de_emergencia).toEqual({ valor: 5000, meses_de_essenciais_cobertos: 2, caixinha_com_nome_de_reserva: true });
    expect(summary.referencias_mercado.selic).toMatch(/% ao ano \(.+\)/);
  });

  it('cabe no limite que a função aceita (15 mil caracteres)', () => {
    expect(sent.length).toBeLessThan(15000);
  });
});
