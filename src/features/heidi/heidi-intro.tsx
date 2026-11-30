import { useEffect, useState } from 'react';
import { Pressable } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { HEIDI_ASPECT, HeidiSprite, POSE, hopArc, trotBob, trotPose } from './heidi-sprite';

const SPEED = 260; // pixels por segundo no trote
const STOP_MS = 180; // a paradinha antes do pulo
const HOP_MS = 650;

/**
 * A Heidi chegando: entra trotando pela esquerda, para no meio e dá um pulinho com a gota de mel.
 * Tocar nela faz ela pular de novo. Com "reduzir movimento" ligado, ela só aparece parada.
 */
export function HeidiIntro({ height = 110 }: { height?: number }) {
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const spriteWidth = height * HEIDI_ASPECT;

  // Distância de fora da tela (esquerda) até o meio, e quanto tempo o trote leva.
  const travel = width / 2 + spriteWidth / 2;
  const trotMs = Math.max(500, (travel / SPEED) * 1000);
  const hopStart = trotMs + STOP_MS;
  const total = hopStart + HOP_MS;

  const t = useSharedValue(0); // tempo da animação, em milissegundos

  useEffect(() => {
    if (!width) return;
    if (reduceMotion) {
      t.value = total;
      return;
    }
    t.value = 0;
    t.value = withDelay(250, withTiming(total, { duration: total, easing: Easing.linear }));
  }, [width, reduceMotion, total, t]);

  const pose = useDerivedValue(() => {
    if (t.value < trotMs) return trotPose(t.value);
    if (t.value >= hopStart && t.value < total) return POSE.pulo;
    return POSE.parada;
  });

  const style = useAnimatedStyle(() => {
    const trotting = t.value < trotMs;
    return {
      opacity: width ? 1 : 0,
      transform: [
        { translateX: trotting ? -travel * (1 - t.value / trotMs) : 0 },
        { translateY: trotting ? trotBob(t.value, height) : hopArc((t.value - hopStart) / HOP_MS, height) },
      ],
    };
  });

  const hopAgain = () => {
    if (reduceMotion || t.get() < total) return;
    t.set(hopStart);
    t.set(withTiming(total, { duration: HOP_MS, easing: Easing.linear }));
  };

  return (
    <Pressable
      onPress={hopAgain}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      accessible={false}
      style={{ width: '100%', height: height * 1.4, overflow: 'hidden', justifyContent: 'flex-end', alignItems: 'center' }}>
      <Animated.View style={style}>
        <HeidiSprite height={height} pose={pose} />
      </Animated.View>
    </Pressable>
  );
}
