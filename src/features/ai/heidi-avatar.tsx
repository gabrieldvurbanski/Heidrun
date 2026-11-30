import { useEffect } from 'react';
import { Image } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

const AVATAR = require('../../../assets/brand/heidi-avatar.png');

/**
 * A Heidi, cabrinha do chat (recorte da mascote do Heidrun).
 * Com `thinking`, ela balança a cabeça devagar enquanto a resposta não chega.
 */
export function HeidiAvatar({ size = 36, thinking = false }: { size?: number; thinking?: boolean }) {
  const reduceMotion = useReducedMotion();
  const tilt = useSharedValue(0);

  useEffect(() => {
    if (thinking && !reduceMotion) {
      tilt.value = withRepeat(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.sin) }), -1, true);
    } else {
      cancelAnimation(tilt);
      tilt.value = withTiming(0, { duration: 200 });
    }
  }, [thinking, reduceMotion, tilt]);

  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${(tilt.value - 0.5) * 12 * (thinking ? 1 : 0)}deg` }, { translateY: -tilt.value * 2 }],
  }));

  return (
    <Animated.View
      accessible={false}
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: 'rgba(255, 214, 120, 0.35)',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.35)',
        },
        style,
      ]}>
      <Image source={AVATAR} style={{ width: size, height: size }} accessibilityIgnoresInvertColors />
    </Animated.View>
  );
}
