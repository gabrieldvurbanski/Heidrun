import { View } from 'react-native';
import { Link } from 'expo-router';

import { SectionHeader } from '@/components/section-header';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import type { CategoryLimitProgress } from './category-limits';
import { LimitBar } from './limit-bar';

const MAX_SHOWN = 4;

/** Tela inicial: as categorias com limite, das mais apertadas para as mais folgadas. */
export function LimitsCard({ progress }: { progress: CategoryLimitProgress[] }) {
  if (!progress.length) return null;
  return (
    <View>
      <SectionHeader
        title="Limites do mês"
        action={
          <Link href="/orcamento">
            <AppText variant="label" tone="primary" className="font-sans-semibold">
              {progress.length > MAX_SHOWN ? `Ver os ${progress.length}` : 'Ajustar'}
            </AppText>
          </Link>
        }
      />
      <Glass className="gap-4 p-5">
        {progress.slice(0, MAX_SHOWN).map((item) => (
          <LimitBar key={item.id} name={item.name} spentCents={item.spentCents} limitCents={item.limitCents} status={item.status} />
        ))}
      </Glass>
    </View>
  );
}
