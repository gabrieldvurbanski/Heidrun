import { View } from 'react-native';

import { ErrorState, LoadingState } from '@/components/load-state';
import { Screen } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';
import { friendlyError, useSettings } from '@/features/finance/api';
import { InsightCard } from '@/features/insights/insight-card';
import { useInsights } from '@/features/insights/use-insights';

/** Dicas, alertas e conquistas, calculados a partir do perfil e dos gastos. */
export default function TipsScreen() {
  const settings = useSettings();
  const { insights, isReady, error, retry } = useInsights();
  const name = settings.data?.display_name;

  return (
    <Screen>
      <View className="gap-2">
        <AppText variant="title">{name ? `Dicas para você, ${name}` : 'Dicas para você'}</AppText>
        <AppText tone="muted">
          Baseadas no seu perfil e nos seus gastos. Elas mudam sozinhas conforme você registra.
        </AppText>
      </View>

      {error ? (
        <ErrorState message={friendlyError(error)} onRetry={retry} />
      ) : !isReady ? (
        <LoadingState />
      ) : (
        <View className="gap-3">
          {insights.map((insight) => (
            <InsightCard key={insight.id} insight={insight} />
          ))}
        </View>
      )}

      <AppText variant="caption" tone="muted">
        As dicas são educação financeira calculada com os seus próprios dados. Não são recomendação de investimento.
      </AppText>
    </Screen>
  );
}
