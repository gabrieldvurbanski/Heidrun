import { View } from 'react-native';
import { Check } from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { useTheme } from '@/theme/theme-provider';
import { STAGE_TITLES, type Stage, type StageStep } from './stage';

import { palette } from '@/theme/palette';
const STEPS: StageStep[] = [1, 2, 3, 4, 5];
const CREAM = palette.onAmberMuted; // texto secundário sobre âmbar

/** "Sua etapa agora": a trilha das 5 etapas, com a atual em destaque. */
export function StageCard({ stage }: { stage: Stage }) {
  const { colors } = useTheme();

  return (
    <Glass tint="amber" radius={28} className="gap-4 p-5">
      {/* Leitor de tela: lê a etapa como uma frase só. */}
      <View accessible accessibilityLabel={`Sua etapa agora: ${stage.step} de 5, ${stage.title}. ${stage.body}`} className="gap-1">
        <AppText variant="caption" className="font-sans-semibold" style={{ color: CREAM }}>
          Sua etapa agora · {stage.step} de 5
        </AppText>
        <AppText variant="heading">{stage.title}</AppText>
        <AppText style={{ color: CREAM }}>{stage.body}</AppText>
      </View>

      <View className="gap-2" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {STEPS.map((step) => {
          const done = step < stage.step;
          const current = step === stage.step;
          return (
            <View key={step} className="flex-row items-center gap-3">
              <View
                className="h-6 w-6 items-center justify-center rounded-full"
                style={{
                  backgroundColor: done ? colors.income : current ? colors.primary : palette.surfaceMuted,
                }}>
                {done ? (
                  <Check size={14} color={colors.onPrimary} strokeWidth={3} />
                ) : (
                  <AppText variant="caption" className="font-sans-bold" style={{ color: current ? colors.onPrimary : colors.inkMuted }}>
                    {step}
                  </AppText>
                )}
              </View>
              <AppText
                variant="label"
                className={current ? 'font-sans-semibold' : undefined}
                style={{ color: current ? colors.ink : done ? CREAM : colors.inkMuted }}>
                {STAGE_TITLES[step]}
              </AppText>
            </View>
          );
        })}
      </View>
    </Glass>
  );
}
