import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { PrimaryButton } from '@/components/ui/primary-button';
import { friendlyError, useSaveCategoryLimit } from '@/features/finance/api';
import type { Category, Transaction } from '@/lib/database.types';
import { centsFromDigits, formatBRL, formatPercent } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';
import { categoryLimitProgress, suggestedLimitCents } from './category-limits';
import { LimitBar } from './limit-bar';

import { palette, tint } from '@/theme/palette';
type Movement = Pick<Transaction, 'type' | 'amount_cents' | 'charged_on' | 'category_id'>;

type LimitsEditorProps = {
  categories: Category[];
  /** Lançamentos do mês atual e dos 3 anteriores (para o progresso e a sugestão). */
  transactions: Movement[];
  budgetCents: number | null;
  today: string;
};

/** Limites por categoria: ver como está cada um e definir, mudar ou tirar o limite. */
export function LimitsEditor({ categories, transactions, budgetCents, today }: LimitsEditorProps) {
  const expenseCategories = categories.filter((c) => c.type === 'expense');
  const progress = new Map(categoryLimitProgress(transactions, expenseCategories, today).map((p) => [p.id, p]));
  const [openId, setOpenId] = useState<string | null>(null);

  const totalLimits = expenseCategories.reduce((sum, c) => sum + (c.monthly_limit_cents ?? 0), 0);
  // Categorias com limite primeiro (as mais apertadas no topo); depois as sem limite, na ordem do app.
  const sorted = [...expenseCategories].sort(
    (a, b) => (progress.get(b.id)?.ratio ?? -1) - (progress.get(a.id)?.ratio ?? -1),
  );

  return (
    <View className="gap-3">
      <AppText tone="muted">
        Um teto para cada tipo de gasto. O app avisa quando passa de 80% e quando estoura, e mostra como fica o limite na hora de
        registrar um gasto.
      </AppText>
      {totalLimits > 0 && (
        <AppText variant="caption" tone={budgetCents && totalLimits > budgetCents ? 'expense' : 'muted'}>
          Soma dos limites: {formatBRL(totalLimits)}
          {budgetCents
            ? totalLimits > budgetCents
              ? `, ${formatBRL(totalLimits - budgetCents)} acima do orçamento de ${formatBRL(budgetCents)}. Vale reduzir algum.`
              : ` (${formatPercent(totalLimits / budgetCents)} do orçamento de ${formatBRL(budgetCents)}).`
            : '.'}
        </AppText>
      )}
      <Glass className="py-1">
        {sorted.map((category, index) => (
          <LimitRow
            key={category.id}
            category={category}
            progress={progress.get(category.id)}
            suggestion={suggestedLimitCents(transactions, category.id, today)}
            open={openId === category.id}
            onToggle={() => setOpenId((current) => (current === category.id ? null : category.id))}
            isLast={index === sorted.length - 1}
          />
        ))}
      </Glass>
      <AppText variant="caption" tone="muted">
        Conta o que é cobrado no mês, inclusive contas já agendadas. Compras no cartão contam no mês em que a fatura vence.
      </AppText>
    </View>
  );
}

type LimitRowProps = {
  category: Category;
  progress: ReturnType<typeof categoryLimitProgress>[number] | undefined;
  suggestion: number | null;
  open: boolean;
  onToggle: () => void;
  isLast: boolean;
};

function LimitRow({ category, progress, suggestion, open, onToggle, isLast }: LimitRowProps) {
  const { colors } = useTheme();
  const save = useSaveCategoryLimit();
  const saved = category.monthly_limit_cents ?? 0;
  const [draftCents, setDraftCents] = useState<number | null>(null);
  const value = draftCents ?? saved;

  const commit = (cents: number | null) =>
    save.mutate({ categoryId: category.id, cents }, { onSuccess: () => { setDraftCents(null); onToggle(); } });

  return (
    <View className="px-4 py-3" style={isLast ? undefined : { borderBottomWidth: 1, borderBottomColor: tint.hairline }}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${category.name}: ${saved ? `limite de ${formatBRL(saved)}` : 'sem limite'}. Toque para ${saved ? 'mudar' : 'definir'}.`}
        className="active:opacity-70">
        {progress ? (
          <View className="flex-row items-center gap-2">
            <View className="flex-1">
              <LimitBar name={category.name} spentCents={progress.spentCents} limitCents={progress.limitCents} status={progress.status} />
            </View>
            {open ? <ChevronUp size={18} color={colors.inkMuted} /> : <ChevronDown size={18} color={colors.inkMuted} />}
          </View>
        ) : (
          <View className="min-h-[36px] flex-row items-center justify-between gap-2">
            <AppText variant="label" className="flex-1">
              {category.name}
            </AppText>
            <AppText variant="caption" tone="primary" className="font-sans-semibold">
              {open ? 'Fechar' : 'Definir limite'}
            </AppText>
          </View>
        )}
      </Pressable>

      {open && (
        <View className="mt-3 gap-2">
          <Glass tint="amber" radius={18} className="gap-0.5 px-4 py-2.5">
            <AppText variant="caption" style={{ color: palette.onAmberMuted }}>
              Limite por mês
            </AppText>
            <TextInput
              value={formatBRL(value)}
              onChangeText={(text) => setDraftCents(centsFromDigits(text))}
              keyboardType="number-pad"
              selectionColor={colors.primary}
              accessibilityLabel={`Limite por mês de ${category.name}`}
              autoFocus
              className="font-display-bold text-[26px] leading-[34px] text-ink"
              style={{ outlineStyle: 'none' } as object}
            />
          </Glass>
          {suggestion && suggestion !== value && (
            <PrimaryButton label={`Usar a média: ${formatBRL(suggestion)}`} variant="ghost" onPress={() => setDraftCents(suggestion)} />
          )}
          {save.error && <AppText tone="expense">{friendlyError(save.error)}</AppText>}
          <View className="flex-row gap-2">
            {saved > 0 && (
              <View className="flex-1">
                <PrimaryButton label="Tirar limite" variant="danger" onPress={() => commit(null)} disabled={save.isPending} />
              </View>
            )}
            <View className="flex-1">
              <PrimaryButton
                label="Salvar"
                onPress={() => commit(value > 0 ? value : null)}
                loading={save.isPending}
                disabled={value === saved}
              />
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
