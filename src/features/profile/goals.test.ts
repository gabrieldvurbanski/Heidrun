import { describe, expect, it } from 'vitest';

import { suggestedBudgetCents } from './goals';

describe('orçamento sugerido', () => {
  it('é 80% da renda, arredondado para dezenas de reais', () => {
    expect(suggestedBudgetCents(450000)).toBe(360000); // R$ 4.500 -> R$ 3.600
    expect(suggestedBudgetCents(312345)).toBe(250000); // R$ 3.123,45 -> R$ 2.500
  });
});
