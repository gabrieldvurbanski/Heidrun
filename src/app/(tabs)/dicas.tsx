import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight, Sparkles } from 'lucide-react-native';

import { ErrorState, LoadingState } from '@/components/load-state';
import { Screen } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { friendlyError, useSettings } from '@/features/finance/api';
import { InsightCard } from '@/features/insights/insight-card';
import { StageCard } from '@/features/insights/stage-card';
import { useTheme } from '@/theme/theme-provider';
import { useInsights } from '@/features/insights/use-insights';

/** Dicas, alertas e conquistas: a etapa em que a pessoa está e o que fazer agora. */
export default function TipsScreen() {
  const settings = useSettings();
  const { colors } = useTheme();
  const { insights, stage, isReady, error, retry } = useInsights();
  const name = settings.data?.display_name;

  return (
    <Screen>
      <View className="gap-2">
        <AppText variant="title">{name ? `Dicas para você, ${name}` : 'Dicas para você'}</AppText>
        <AppText tone="muted">
          Calculadas com tudo o que você registra: gastos, entradas, cartões, caixinhas e investimentos. Toque em
          &quot;Por quê?&quot; para ver a explicação e a fonte.
        </AppText>
      </View>

      <Pressable
        onPress={() => router.push('/assistente')}
        accessibilityRole="button"
        accessibilityLabel="Abrir o assistente: tire dúvidas com base nos seus números e peça a análise do mês"
        className="active:opacity-80">
        <Glass className="flex-row items-center gap-3 p-4">
          <Glass tint="amber" radius={999} style={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center' }}>
            <Sparkles size={20} color={colors.primary} strokeWidth={1.9} />
          </Glass>
          <View className="flex-1 gap-0.5">
            <AppText variant="bodyStrong">Pergunte à assistente</AppText>
            <AppText variant="caption" tone="muted">
              Tire dúvidas com base nos seus números e peça a análise do mês.
            </AppText>
          </View>
          <ChevronRight size={20} color={colors.inkMuted} />
        </Glass>
      </Pressable>

      {error ? (
        <ErrorState message={friendlyError(error)} onRetry={retry} />
      ) : !isReady ? (
        <LoadingState />
      ) : (
        <View className="gap-3">
          {stage && <StageCard stage={stage} />}
          {insights.map((insight) => (
            <InsightCard key={insight.id} insight={insight} />
          ))}
        </View>
      )}

      <AppText variant="caption" tone="muted">
        As dicas são educação financeira calculada com os seus próprios dados, com base em fontes como Banco Central,
        IBGE e FGC. Não são recomendação de investimento: para indicar produtos específicos, procure um consultor
        registrado na CVM.
      </AppText>
    </Screen>
  );
}
