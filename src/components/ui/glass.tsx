import type { ComponentRef, ReactNode, RefObject } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';

import { glass, tint as tones } from '@/theme/palette';

type GlassProps = {
  children?: ReactNode;
  /** 'neutral' = vidro fumê · 'amber' = vidro com luz âmbar por dentro (destaques). */
  tint?: 'neutral' | 'amber';
  /**
   * Desfoque REAL do que está atrás. Custa desempenho, então só use quando
   * algo passa por trás do vidro (ex.: a barra de abas sobre a lista rolando).
   * Sem ele, o vidro continua translúcido com reflexo e sombra interna.
   */
  blur?: boolean;
  /** Android: a área que o desfoque deve "enxergar" (veja BlurTargetView). */
  blurTarget?: RefObject<ComponentRef<typeof View> | null>;
  radius?: number;
  className?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * Material de vidro do app ("liquid glass").
 * Camadas, de baixo para cima: desfoque (opcional) → tinta translúcida →
 * reflexo diagonal → conteúdo. A sombra interna dá a borda iluminada em cima.
 */
export function Glass({ children, tint = 'neutral', blur, blurTarget, radius = 28, className, style }: GlassProps) {
  const isAmber = tint === 'amber';

  return (
    <View
      className={className}
      style={[
        {
          borderRadius: radius,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: isAmber ? tones.amberBorder : glass.border,
          backgroundColor: isAmber ? '#FDF1D2' : glass.fill,
          boxShadow: `${isAmber ? glass.innerShadowAmber : glass.innerShadow}, ${glass.dropShadow}`,
        },
        style,
      ]}>
      {blur && (
        <BlurView
          intensity={40}
          tint="systemUltraThinMaterialLight"
          blurMethod="dimezisBlurViewSdk31Plus"
          blurTarget={blurTarget}
          style={{ position: 'absolute', inset: 0 }}
        />
      )}
      {/* Reflexo: luz entrando pelo canto superior esquerdo */}
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(255,255,255,0.55)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0.15)']}
        locations={[0, 0.45, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ position: 'absolute', inset: 0 }}
      />
      {children}
    </View>
  );
}
