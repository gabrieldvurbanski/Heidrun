import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '@/components/ui/app-text';
import { onCelebrate } from './celebrate';
import { HEIDI_ASPECT, HeidiSprite, POSE, hopArc, trotBob, trotPose } from './heidi-sprite';

import { palette } from '@/theme/palette';
const HEIGHT = 96;
const SPEED = 240; // pixels por segundo no trote
const STOP_MS = 150;
const HOP_MS = 650;
const PAUSE_AFTER_MS = 450; // parada depois do pulo, com o balão ainda aberto
const FADE_MS = 200;
const STILL_MS = 2200; // com "reduzir movimento": tempo que ela fica na tela, parada

type Celebration = { id: number; message: string };

/** Fica no layout raiz e mostra a Heidi sempre que alguém chama `celebrate()`. Uma de cada vez. */
export function HeidiCelebrationHost() {
  const [current, setCurrent] = useState<Celebration | null>(null);
  const finish = useCallback(() => setCurrent(null), []);

  useEffect(
    () =>
      onCelebrate((message) => {
        setCurrent((now) => now ?? { id: Date.now(), message });
      }),
    [],
  );

  if (!current) return null;
  return <HeidiRun key={current.id} message={current.message} onDone={finish} />;
}

/**
 * A Heidi atravessa a parte de baixo da tela: entra trotando, para no meio, pula com a gota de mel
 * (com o balão da comemoração) e sai trotando pela direita. Não bloqueia toques na tela.
 */
function HeidiRun({ message, onDone }: { message: string; onDone: () => void }) {
  const reduceMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const spriteWidth = HEIGHT * HEIDI_ASPECT;

  const travel = width / 2 + spriteWidth / 2; // de fora da tela até o meio
  const trotMs = (travel / SPEED) * 1000;
  const hopStart = trotMs + STOP_MS;
  const exitStart = hopStart + HOP_MS + PAUSE_AFTER_MS;
  const total = reduceMotion ? STILL_MS : exitStart + trotMs;

  const t = useSharedValue(0);

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`A Heidi comemora: ${message}`);
    // ReduceMotion.Never: este é o relógio da cena. Com "reduzir movimento" ligado ela já não anda
    // (só aparece e some devagar); sem isso, o Reanimated pularia o relógio e ela sumiria na hora.
    t.value = withTiming(total, { duration: total, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (finished) => {
      if (finished) runOnJS(onDone)();
    });
  }, [message, onDone, t, total]);

  const pose = useDerivedValue(() => {
    if (reduceMotion) return POSE.pulo;
    if (t.value < trotMs || t.value >= exitStart) return trotPose(t.value);
    if (t.value >= hopStart && t.value < hopStart + HOP_MS) return POSE.pulo;
    return POSE.parada;
  });

  const goatStyle = useAnimatedStyle(() => {
    if (reduceMotion) {
      return { opacity: Math.min(t.value / FADE_MS, (total - t.value) / FADE_MS, 1) };
    }
    let x = 0;
    let y = 0;
    if (t.value < trotMs) {
      x = -travel * (1 - t.value / trotMs);
      y = trotBob(t.value, HEIGHT);
    } else if (t.value >= exitStart) {
      x = travel * ((t.value - exitStart) / trotMs);
      y = trotBob(t.value, HEIGHT);
    } else {
      y = hopArc((t.value - hopStart) / HOP_MS, HEIGHT);
    }
    return { opacity: 1, transform: [{ translateX: x }, { translateY: y }] };
  });

  // O balão aparece quando ela para e some quando ela volta a trotar.
  const bubbleStyle = useAnimatedStyle(() => {
    const showFrom = reduceMotion ? 0 : trotMs;
    const showUntil = reduceMotion ? total : exitStart;
    const opacity = Math.max(0, Math.min((t.value - showFrom) / FADE_MS, (showUntil - t.value) / FADE_MS, 1));
    return { opacity, transform: [{ translateY: (1 - opacity) * 6 }] };
  });

  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 92, alignItems: 'center' }}>
      <Animated.View
        style={[
          {
            marginBottom: 6,
            maxWidth: Math.min(260, width - 32),
            paddingHorizontal: 14,
            paddingVertical: 8,
            borderRadius: 18,
            backgroundColor: palette.surface,
            borderWidth: 1,
            borderColor: 'rgba(245, 195, 59, 0.45)',
            boxShadow: '0 6px 18px rgba(110, 80, 20, 0.2)',
          },
          bubbleStyle,
        ]}>
        <AppText variant="label" tone="primary" className="text-center font-sans-semibold" numberOfLines={2}>
          {message}
        </AppText>
      </Animated.View>
      <Animated.View style={[{ width: spriteWidth }, goatStyle]}>
        <HeidiSprite height={HEIGHT} pose={pose} />
      </Animated.View>
    </View>
  );
}
