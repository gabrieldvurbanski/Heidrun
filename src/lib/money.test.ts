import { describe, expect, it } from 'vitest';

import { centsFromDigits, formatBRL, MAX_AMOUNT_CENTS } from './money';

describe('centsFromDigits (campo de valor estilo caixa eletrônico)', () => {
  it('os dígitos entram como centavos', () => {
    expect(centsFromDigits('1250')).toBe(1250);
    expect(centsFromDigits('R$ 12,50')).toBe(1250);
  });
  it('vazio ou só zeros vira zero', () => {
    expect(centsFromDigits('')).toBe(0);
    expect(centsFromDigits('000')).toBe(0);
  });
  it('respeita o limite máximo', () => {
    expect(centsFromDigits('9999999999999')).toBe(MAX_AMOUNT_CENTS);
  });
});

describe('formatBRL', () => {
  it('formata em reais', () => {
    expect(formatBRL(348290).replace(/\s/g, ' ')).toBe('R$ 3.482,90');
  });
});
