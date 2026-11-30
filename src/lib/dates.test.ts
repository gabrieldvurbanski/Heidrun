import { describe, expect, it } from 'vitest';

import {
  addDays,
  ageOn,
  daysLeftInMonth,
  formatRelativeDay,
  isBirthday,
  maskBRDate,
  monthEnd,
  monthStart,
  parseBRDate,
} from './dates';

describe('datas', () => {
  it('início e fim de mês, com deslocamento', () => {
    expect(monthStart('2026-11-18')).toBe('2026-11-01');
    expect(monthStart('2026-01-15', -1)).toBe('2025-12-01');
    expect(monthEnd('2028-02-10')).toBe('2028-02-29');
  });
  it('dias restantes contam hoje', () => {
    expect(daysLeftInMonth('2026-11-18')).toBe(13);
    expect(daysLeftInMonth('2026-11-30')).toBe(1);
  });
  it('Hoje / Ontem / data curta', () => {
    expect(formatRelativeDay('2026-11-18', '2026-11-18')).toBe('Hoje');
    expect(formatRelativeDay('2026-11-17', '2026-11-18')).toBe('Ontem');
    expect(formatRelativeDay('2026-11-01', '2026-11-18')).toBe('01 de nov');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('lê datas digitadas e recusa datas que não existem', () => {
    expect(parseBRDate('18/11/2026')).toBe('2026-11-18');
    expect(parseBRDate('31/02/2026')).toBeNull();
    expect(parseBRDate('2026-11-18')).toBeNull();
  });
});


describe('perfil: data de nascimento', () => {
  it('coloca as barras sozinho enquanto digita', () => {
    expect(maskBRDate('14')).toBe('14');
    expect(maskBRDate('1403')).toBe('14/03');
    expect(maskBRDate('14031995')).toBe('14/03/1995');
    expect(maskBRDate('14/03/19956')).toBe('14/03/1995');
  });
  it('reconhece o aniversário pelo dia e mês', () => {
    expect(isBirthday('1995-03-14', '2026-03-14')).toBe(true);
    expect(isBirthday('1995-03-14', '2026-03-15')).toBe(false);
  });
  it('quem nasceu em 29/02 comemora em 28/02 nos anos comuns', () => {
    expect(isBirthday('2000-02-29', '2027-02-28')).toBe(true);
    expect(isBirthday('2000-02-29', '2028-02-28')).toBe(false);
    expect(isBirthday('2000-02-29', '2028-02-29')).toBe(true);
  });
  it('calcula a idade', () => {
    expect(ageOn('1995-03-14', '2026-03-14')).toBe(31);
    expect(ageOn('1995-03-14', '2026-03-13')).toBe(30);
  });
});
