import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from './ui/app-text';
import { Glass } from './ui/glass';
import { PrimaryButton } from './ui/primary-button';

import { palette } from '@/theme/palette';
/** Um "osso" do esqueleto: um bloco claro no lugar do texto que ainda vai chegar. */
function Bone({ width, height = 12 }: { width: number | `${number}%`; height?: number }) {
  return (
    <View
      style={{
        width,
        height,
        borderRadius: height / 2,
        backgroundColor: palette.surfaceMuted,
      }}
    />
  );
}

/**
 * Enquanto os dados chegam: blocos no formato do conteúdo, pulsando devagar
 * (parados, com "reduzir movimento" ligado). Parece mais rápido do que uma roda girando.
 */
export function LoadingState() {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (!reduceMotion) pulse.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [reduceMotion, pulse]);

  const style = useAnimatedStyle(() => ({
    opacity: 0.55 + pulse.value * 0.45,
  }));

  return (
    // Layout (gap) num View comum: no navegador, classes do NativeWind não pegam no Animated.View.
    <Animated.View style={style} accessible accessibilityRole="progressbar" accessibilityLabel="Carregando seus dados">
      <View className="gap-4">
        <Glass className="gap-3 p-5">
          <Bone width="35%" />
          <Bone width="60%" height={28} />
          <Bone width="85%" />
        </Glass>
        <Glass className="gap-3 p-5">
          <Bone width="45%" />
          <Bone width="100%" height={10} />
          <Bone width="70%" />
        </Glass>
        <AppText variant="caption" tone="muted" className="text-center">
          Carregando seus dados…
        </AppText>
      </View>
    </Animated.View>
  );
}

/** Quando a busca falha: diz o problema e oferece tentar de novo. */
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Glass className="gap-4 p-5">
      <View className="gap-1">
        <AppText variant="heading">Não deu para carregar</AppText>
        <AppText tone="muted">{message}</AppText>
      </View>
      <PrimaryButton label="Tentar de novo" variant="ghost" onPress={onRetry} />
    </Glass>
  );
}
