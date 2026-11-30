import { describe, expect, it } from 'vitest';

import { closedInTheGreen } from './month-green';

const income = (cents: number, charged_on: string) => ({ type: 'income' as const, amount_cents: cents, charged_on, category_id: null });
const expense = (cents: number, charged_on: string) => ({ type: 'expense' as const, amount_cents: cents, charged_on, category_id: null });

describe('closedInTheGreen', () => {
  it('comemora quando o mês passado teve mais entradas que gastos', () => {
    const result = closedInTheGreen([income(400000, '2026-10-05'), expense(340000, '2026-10-20')], '2026-11-30');
    expect(result).toMatchObject({ monthISO: '2026-10-01', savedCents: 60000 });
    expect(result?.message).toMatch(/^Outubro fechou no azul: sobraram R\$\s600,00!$/);
  });

  it('não comemora no vermelho nem empatado', () => {
    expect(closedInTheGreen([income(100000, '2026-10-05'), expense(120000, '2026-10-06')], '2026-11-02')).toBeNull();
    expect(closedInTheGreen([income(100000, '2026-10-05'), expense(100000, '2026-10-06')], '2026-11-02')).toBeNull();
  });

  it('não comemora se faltou registrar entradas ou gastos', () => {
    expect(closedInTheGreen([income(100000, '2026-10-05')], '2026-11-02')).toBeNull();
    expect(closedInTheGreen([expense(100000, '2026-10-05')], '2026-11-02')).toBeNull();
    expect(closedInTheGreen([], '2026-11-02')).toBeNull();
  });

  it('olha só o mês passado (ignora este mês e os anteriores) e vira o ano certo', () => {
    const items = [
      income(900000, '2026-11-01'), // este mês
      expense(900000, '2026-09-15'), // retrasado
      income(50000, '2026-12-10'),
      expense(20000, '2026-12-31'),
    ];
    expect(closedInTheGreen(items, '2026-11-15')).toBeNull();
    expect(closedInTheGreen(items, '2027-01-03')).toMatchObject({ monthISO: '2026-12-01', savedCents: 30000 });
  });
});
