import { describe, expect, it } from 'vitest';

import { nthBusinessDay } from './dates';
import { easterSunday, holidayName, holidaysOf, isBusinessDay } from './holidays';

describe('feriados nacionais', () => {
  it('Páscoa certa em anos conhecidos', () => {
    expect(easterSunday(2024)).toBe('2024-03-31');
    expect(easterSunday(2025)).toBe('2025-04-20');
    expect(easterSunday(2026)).toBe('2026-04-05');
    expect(easterSunday(2027)).toBe('2027-03-28');
    expect(easterSunday(2030)).toBe('2030-04-21');
  });

  it('móveis de 2026: Carnaval 16 e 17/02, Sexta-feira Santa 03/04, Corpus Christi 04/06', () => {
    expect(holidayName('2026-02-16')).toBe('Carnaval');
    expect(holidayName('2026-02-17')).toBe('Carnaval');
    expect(holidayName('2026-04-03')).toBe('Sexta-feira Santa');
    expect(holidayName('2026-06-04')).toBe('Corpus Christi');
  });

  it('13 feriados por ano (Consciência Negra só a partir de 2024)', () => {
    expect(holidaysOf(2026).size).toBe(13);
    expect(holidayName('2026-11-20')).toBe('Consciência Negra');
    expect(holidayName('2023-11-20')).toBeNull();
  });

  it('dia útil: segunda a sexta e não feriado', () => {
    expect(isBusinessDay('2026-11-30')).toBe(true); // segunda
    expect(isBusinessDay('2026-11-28')).toBe(false); // sábado
    expect(isBusinessDay('2026-11-02')).toBe(false); // Finados, segunda
  });
});

describe('nthBusinessDay com feriados', () => {
  it('pula a Sexta-feira Santa: 5º dia útil de abril/2026 é 08/04 (sem feriado seria 07/04)', () => {
    expect(nthBusinessDay(5, '2026-04-01')).toBe('2026-04-08');
  });
  it('pula Finados: 1º dia útil de novembro/2026 é 03/11', () => {
    expect(nthBusinessDay(1, '2026-11-01')).toBe('2026-11-03');
  });
  it('pula Ano-Novo e o Carnaval', () => {
    expect(nthBusinessDay(1, '2027-01-01')).toBe('2027-01-04'); // 01/01 sexta (feriado), 02-03 fim de semana
    expect(nthBusinessDay(5, '2026-02-01')).toBe('2026-02-06'); // Carnaval é dia 16, não atrapalha
    expect(nthBusinessDay(11, '2026-02-01')).toBe('2026-02-18'); // 16 e 17 pulados
  });
});
