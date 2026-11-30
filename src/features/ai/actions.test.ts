import { describe, expect, it } from 'vitest';

import { historyNote, resolveAction, sameName, type ActionContext, type RawAction } from './actions';

const ctx: ActionContext = {
  today: '2026-11-30',
  categories: [
    { id: 'merc', name: 'Mercado', type: 'expense' },
    { id: 'saude', name: 'Saúde', type: 'expense' },
    { id: 'sal', name: 'Salário', type: 'income' },
    { id: 'extra', name: 'Renda extra', type: 'income' },
  ],
  accounts: [
    { id: 'cc', name: 'Conta corrente' },
    { id: 'carteira', name: 'Carteira' },
  ],
  cards: [{ id: 'nu', name: 'Nubank', payment_account_id: 'cc' }],
  investments: [
    { id: 'res', name: 'Reserva de emergência', target_cents: null },
    { id: 'viagem', name: 'Viagem', target_cents: 500000 },
  ],
  balances: new Map([
    ['res', 100000],
    ['viagem', 450000],
  ]),
  budgetCents: 250000,
};

const act = (name: string, input: unknown): RawAction => ({ id: 't1', name, input });
const lancamento = (over: Record<string, unknown> = {}) =>
  act('registrar_lancamento', { tipo: 'gasto', valor: 45.9, data: '2026-11-29', categoria: 'Mercado', descricao: 'Padaria', pagar_com: null, ...over });

describe('sameName', () => {
  it('ignora maiúsculas, acentos e espaços nas pontas', () => {
    expect(sameName(' saude ', 'Saúde')).toBe(true);
    expect(sameName('Mercado', 'Mercadinho')).toBe(false);
  });
});

describe('registrar lançamento', () => {
  it('gasto na conta principal: monta o cartão e o que será salvo', () => {
    const result = resolveAction(lancamento(), ctx);
    expect(result).toMatchObject({
      ok: true,
      title: 'Registrar gasto',
      plan: {
        kind: 'transaction',
        insert: { type: 'expense', amount_cents: 4590, occurred_on: '2026-11-29', category_id: 'merc', description: 'Padaria', account_id: 'cc', credit_card_id: null },
      },
    });
    if (result.ok) expect(result.fields.map((f) => f.value)).toEqual(['R$ 45,90', 'Mercado', '29/11/2026', 'Conta corrente', 'Padaria']);
  });

  it('no cartão: grava o cartão e a conta que paga a fatura', () => {
    const result = resolveAction(lancamento({ pagar_com: 'nubank', categoria: 'saude' }), ctx);
    expect(result.ok && result.plan).toMatchObject({ insert: { category_id: 'saude', account_id: 'cc', credit_card_id: 'nu' } });
  });

  it('entrada: só aceita categoria de entrada e não aceita cartão', () => {
    expect(resolveAction(lancamento({ tipo: 'entrada', categoria: 'Renda extra', pagar_com: 'Carteira' }), ctx)).toMatchObject({
      ok: true,
      title: 'Registrar entrada',
      plan: { insert: { type: 'income', category_id: 'extra', account_id: 'carteira' } },
    });
    expect(resolveAction(lancamento({ tipo: 'entrada', categoria: 'Mercado' }), ctx)).toMatchObject({ ok: false, reason: expect.stringMatching(/categoria/) });
    expect(resolveAction(lancamento({ tipo: 'entrada', categoria: 'Salário', pagar_com: 'Nubank' }), ctx)).toMatchObject({ ok: false });
  });

  it('recusa valor, data e nomes inválidos (a IA pode errar)', () => {
    expect(resolveAction(lancamento({ valor: 0 }), ctx).ok).toBe(false);
    expect(resolveAction(lancamento({ valor: -10 }), ctx).ok).toBe(false);
    expect(resolveAction(lancamento({ valor: '45' }), ctx).ok).toBe(false);
    expect(resolveAction(lancamento({ valor: 2_000_000 }), ctx).ok).toBe(false);
    expect(resolveAction(lancamento({ data: '2026-12-01' }), ctx)).toMatchObject({ ok: false, reason: expect.stringMatching(/futuro/) });
    expect(resolveAction(lancamento({ data: '2026-02-31' }), ctx).ok).toBe(false);
    expect(resolveAction(lancamento({ data: '2025-01-01' }), ctx).ok).toBe(false);
    expect(resolveAction(lancamento({ categoria: 'Viagens' }), ctx).ok).toBe(false);
    expect(resolveAction(lancamento({ pagar_com: 'Itaú' }), ctx)).toMatchObject({ ok: false, reason: expect.stringMatching(/Itaú/) });
    expect(resolveAction(lancamento({ tipo: 'transferencia' }), ctx).ok).toBe(false);
    expect(resolveAction(act('registrar_lancamento', null), ctx).ok).toBe(false);
  });

  it('sem nenhuma conta cadastrada, pede para cadastrar', () => {
    expect(resolveAction(lancamento(), { ...ctx, accounts: [] })).toMatchObject({ ok: false, reason: expect.stringMatching(/conta/) });
  });
});

describe('criar caixinha', () => {
  it('com meta, prazo e valor que já tem', () => {
    const result = resolveAction(act('criar_caixinha', { nome: '  Carro novo ', meta: 30000, prazo: '2027-12-01', valor_inicial: 1500 }), ctx);
    expect(result).toMatchObject({
      ok: true,
      plan: { kind: 'create-investment', insert: { name: 'Carro novo', kind: 'caixinha', target_cents: 3000000, target_date: '2027-12-01' }, openingCents: 150000 },
    });
  });

  it('sem meta e sem prazo também vale', () => {
    expect(resolveAction(act('criar_caixinha', { nome: 'Presentes', meta: null, prazo: null, valor_inicial: null }), ctx)).toMatchObject({
      ok: true,
      plan: { insert: { target_cents: null, target_date: null }, openingCents: 0 },
    });
  });

  it('recusa nome repetido, prazo no passado e meta inválida', () => {
    expect(resolveAction(act('criar_caixinha', { nome: 'viagem', meta: null, prazo: null, valor_inicial: null }), ctx).ok).toBe(false);
    expect(resolveAction(act('criar_caixinha', { nome: 'Festa', meta: 100, prazo: '2026-11-30', valor_inicial: null }), ctx).ok).toBe(false);
    expect(resolveAction(act('criar_caixinha', { nome: 'Festa', meta: 0, prazo: null, valor_inicial: null }), ctx).ok).toBe(false);
    expect(resolveAction(act('criar_caixinha', { nome: '  ', meta: null, prazo: null, valor_inicial: null }), ctx).ok).toBe(false);
  });
});

describe('guardar na caixinha', () => {
  it('guarda hoje e mostra o saldo depois', () => {
    const result = resolveAction(act('guardar_na_caixinha', { caixinha: 'reserva de emergencia', valor: 200 }), ctx);
    expect(result).toMatchObject({
      ok: true,
      plan: { kind: 'deposit', insert: { investment_id: 'res', type: 'deposit', amount_cents: 20000, occurred_on: '2026-11-30' }, reachesGoal: null },
    });
    if (result.ok) expect(result.fields[2].value).toBe('R$ 1.200,00');
  });

  it('avisa quando o depósito faz a caixinha bater a meta (a Heidi comemora)', () => {
    expect(resolveAction(act('guardar_na_caixinha', { caixinha: 'Viagem', valor: 500 }), ctx)).toMatchObject({ plan: { reachesGoal: 'Viagem' } });
    expect(resolveAction(act('guardar_na_caixinha', { caixinha: 'Viagem', valor: 100 }), ctx)).toMatchObject({ plan: { reachesGoal: null } });
  });

  it('recusa caixinha que não existe', () => {
    expect(resolveAction(act('guardar_na_caixinha', { caixinha: 'Casa', valor: 100 }), ctx)).toMatchObject({ ok: false, reason: expect.stringMatching(/Casa/) });
  });
});

describe('ajustar orçamento', () => {
  it('mostra o novo e o anterior', () => {
    const result = resolveAction(act('ajustar_orcamento', { valor: 3000 }), ctx);
    expect(result).toMatchObject({ ok: true, plan: { kind: 'budget', cents: 300000 } });
    if (result.ok) expect(result.fields.map((f) => f.value)).toEqual(['R$ 3.000,00', 'R$ 2.500,00']);
  });

  it('recusa zero e ação desconhecida', () => {
    expect(resolveAction(act('ajustar_orcamento', { valor: 0 }), ctx).ok).toBe(false);
    expect(resolveAction(act('apagar_tudo', {}), ctx).ok).toBe(false);
  });
});

describe('registro no histórico', () => {
  it('conta para a Heidi o que aconteceu com a proposta', () => {
    expect(historyNote(resolveAction(act('ajustar_orcamento', { valor: 3000 }), ctx), 'done')).toBe(
      '[Ação proposta: Ajustar orçamento (Novo orçamento do mês: R$ 3.000,00, Antes: R$ 2.500,00) | confirmada e salva]',
    );
  });
});
