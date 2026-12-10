import { useCreditCards, useOpenCardCharges, useRecurringRules } from '@/features/finance/api';
import { todayISO } from '@/lib/dates';
import { upcomingBills } from './bills';

/** Contas a pagar (faturas + contas fixas) dos próximos `horizonDays` dias, já calculadas. */
export function useBills(horizonDays = 40) {
  const today = todayISO();
  const rules = useRecurringRules();
  const cards = useCreditCards();
  const charges = useOpenCardCharges(today);
  const queries = [rules, cards, charges];
  const ready = Boolean(rules.data && cards.data && charges.data);
  return {
    bills: ready ? upcomingBills({ rules: rules.data!, cards: cards.data!, cardCharges: charges.data!, today, horizonDays }) : null,
    error: queries.find((q) => q.error)?.error ?? null,
    retry: () => queries.forEach((q) => q.refetch()),
  };
}
