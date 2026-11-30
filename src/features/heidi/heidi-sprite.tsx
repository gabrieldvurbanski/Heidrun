import { Image, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

/**
 * As poses da Heidi (de perfil, virada para a direita, todas no mesmo enquadramento e no mesmo chão).
 * A ordem importa: a animação escolhe a pose pelo número.
 */
const POSES = [
  require('../../../assets/brand/heidi-parada.png'),
  require('../../../assets/brand/heidi-trote-1.png'),
  require('../../../assets/brand/heidi-trote-2.png'),
  require('../../../assets/brand/heidi-pulo.png'),
];
export const POSE = { parada: 0, trote1: 1, trote2: 2, pulo: 3 } as const;

/** Largura ÷ altura das imagens (750 × 980 no original). */
export const HEIDI_ASPECT = 750 / 980;

/** Duração de cada passo do trote, em milissegundos. */
const STEP_MS = 130;

/** Pose do trote para o instante `ms`: alterna as duas passadas. */
export function trotPose(ms: number): number {
  'worklet';
  return Math.floor(ms / STEP_MS) % 2 === 0 ? POSE.trote1 : POSE.trote2;
}

/** Sobe-e-desce do corpo a cada passada (em pixels, para cima é negativo). */
export function trotBob(ms: number, height: number): number {
  'worklet';
  return -Math.abs(Math.sin((ms / STEP_MS) * Math.PI)) * height * 0.03;
}

/** Altura do pulinho (arco), com `progress` de 0 a 1. */
export function hopArc(progress: number, height: number): number {
  'worklet';
  return -Math.sin(Math.min(Math.max(progress, 0), 1) * Math.PI) * height * 0.4;
}

function PoseLayer({ source, index, pose }: { source: number; index: number; pose: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: pose.value === index ? 1 : 0 }));
  return (
    <Animated.View style={[{ position: 'absolute', inset: 0 }, style]}>
      <Image source={source} style={{ width: '100%', height: '100%' }} resizeMode="contain" accessibilityIgnoresInvertColors />
    </Animated.View>
  );
}

/**
 * A Heidi de corpo inteiro. Todas as poses ficam carregadas, uma em cima da outra,
 * e só a pose atual aparece: a troca é instantânea, sem piscar, como num desenho quadro a quadro.
 */
export function HeidiSprite({ height, pose }: { height: number; pose: SharedValue<number> }) {
  return (
    <View
      style={{ width: height * HEIDI_ASPECT, height }}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {POSES.map((source, index) => (
        <PoseLayer key={index} source={source} index={index} pose={pose} />
      ))}
    </View>
  );
}
