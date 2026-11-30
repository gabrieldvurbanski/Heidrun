import { describe, expect, it } from 'vitest';

import { nthBusinessDay } from '@/lib/dates';
import { cardChargeDate, describeSchedule, occurrenceIn } from './cards';

// Mesmos casos validados na função do banco (card_charge_date / nth_business_day).
describe('fatura do cartão', () => {
  const nubank = { closing_day: 25, due_day: 5 };
  it('antes do fechamento: fatura deste mês; no dia ou depois: a seguinte', () => {
    expect(cardChargeDate('2026-11-20', nubank)).toBe('2026-12-05');
    expect(cardChargeDate('2026-11-24', nubank)).toBe('2026-12-05');
    expect(cardChargeDate('2026-11-25', nubank)).toBe('2027-01-05');
    expect(cardChargeDate('2026-11-28', nubank)).toBe('2027-01-05');
  });
  it('vencimento depois do fechamento no mesmo mês', () => {
    expect(cardChargeDate('2026-11-28', { closing_day: 3, due_day: 10 })).toBe('2026-12-10');
  });
  it('fechamento no dia 31 em fevereiro', () => {
    expect(cardChargeDate('2026-02-20', { closing_day: 31, due_day: 7 })).toBe('2026-03-07');
    expect(cardChargeDate('2026-02-28', { closing_day: 31, due_day: 7 })).toBe('2026-04-07');
  });
});

describe('dia útil', () => {
  it('5º dia útil pulando feriados nacionais, igual ao banco', () => {
    // set/26: 07/09 é Independência -> 08/09 · nov/26: 02/11 é Finados -> 09/11
    expect(['2026-09-01', '2026-10-01', '2026-11-01', '2026-12-01'].map((m) => nthBusinessDay(5, m))).toEqual([
      '2026-09-08', '2026-10-07', '2026-11-09', '2026-12-07',
    ]);
  });
  it('mês com menos dias úteis devolve o último', () => {
    expect(nthBusinessDay(23, '2026-02-01')).toBe('2026-02-27');
  });
  it('regras: dia fixo ou dia útil', () => {
    expect(occurrenceIn({ day_of_month: 31, business_day: null }, '2026-11-01')).toBe('2026-11-30');
    expect(occurrenceIn({ day_of_month: null, business_day: 5 }, '2026-12-01')).toBe('2026-12-07');
    expect(describeSchedule({ day_of_month: null, business_day: 5 })).toBe('5º dia útil');
    expect(describeSchedule({ day_of_month: 20, business_day: null })).toBe('Todo dia 20');
  });
});
