import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

/**
 * Fundo fixo do app: degradê branco quente + "luzes" âmbar suaves.
 * Feito em SVG (gradientes radiais), que é leve e igual em todas as plataformas.
 */
export function AmbientBackground() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="base" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFDF8" />
            <Stop offset="1" stopColor="#F5EEDD" />
          </LinearGradient>
          <RadialGradient id="glowLeft" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#F5A623" stopOpacity="0.10" />
            <Stop offset="1" stopColor="#F5A623" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="dome" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#F5B93B" stopOpacity="0.20" />
            <Stop offset="0.55" stopColor="#F5B93B" stopOpacity="0.06" />
            <Stop offset="1" stopColor="#F5B93B" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="glowRight" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFD86A" stopOpacity="0.14" />
            <Stop offset="1" stopColor="#FFE08A" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#base)" />
        {/* Cúpula de luz atrás do reservatório (o "sol" da tela) */}
        <Ellipse cx="50%" cy="9%" rx="85%" ry="22%" fill="url(#dome)" />
        <Ellipse cx="0%" cy="62%" rx="70%" ry="30%" fill="url(#glowLeft)" />
        <Ellipse cx="105%" cy="88%" rx="60%" ry="26%" fill="url(#glowRight)" />
      </Svg>
    </View>
  );
}
