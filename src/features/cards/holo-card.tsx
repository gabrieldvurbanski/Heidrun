import { useId, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Image,
  Platform,
  Pressable,
  Text,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type TextStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, RadialGradient, Rect, Stop, LinearGradient as SvgLinearGradient } from 'react-native-svg';

import { formatBRL } from '@/lib/money';
import { formatShortDate } from '@/lib/dates';

/**
 * Cartão holográfico.
 *
 * Técnica inspirada no "Holographic Business Card" (21st.dev, aakashmehra),
 * recriada em React Native para funcionar no app e na web:
 *  - inclina em 3D seguindo o dedo, com mola, e "sobe" um pouco ao tocar;
 *  - um brilho (glare) acompanha o dedo;
 *  - foil "Fragmentos": uma faixa colorida que corre com o dedo, misturada por
 *    diferença com uma textura de vidro estilhaçado (nossa, gerada para o app),
 *    e acesa só numa poça de luz em volta do dedo;
 *  - um toque vira o cartão e mostra o verso.
 */

// Proporção de um cartão de crédito de verdade (ISO 7810 ID-1): 85,6 × 53,98 mm.
const CARD_W_MM = 85.6;
const CARD_H_MM = 53.98;

const MAX_TILT = 16; // graus
const PRESS_SCALE = 1.03;
// Em repouso o foil quase some; acende quando o dedo está no cartão.
const HOLO_REST = 0.12;
// Força do efeito (0..1). A raiz quadrada deixa a curva mais suave.
const INTENSITY = 0.55;
const FX = Math.sqrt(INTENSITY);
// Peso do foil "Fragmentos".
const FOIL_K = 0.6;

// Web: o navegador só fica com a rolagem vertical; o arrasto lateral é do cartão.
const WEB_PAN_Y = Platform.OS === 'web' ? ({ touchAction: 'pan-y' } as object) : null;

const SPRING = { stiffness: 180, damping: 18, mass: 0.6 };
const HOLO_SPRING = { stiffness: 120, damping: 20 };
const FLIP_SPRING = { stiffness: 140, damping: 18 };

const SHARDS = require('../../../assets/brand/foil-fragmentos.png');

// Faixa colorida do foil, repetida 4 vezes ao longo da diagonal.
const BAND_HUES = ['#5EEBFF', '#6DFFB0', '#B08CFF', '#FF7AC6', '#FFD95E'];
const BAND_COLORS: string[] = [];
const BAND_LOCATIONS: number[] = [];
for (let cycle = 0; cycle < 4; cycle++) {
  for (let i = 0; i <= BAND_HUES.length; i++) {
    BAND_COLORS.push(BAND_HUES[i % BAND_HUES.length]);
    BAND_LOCATIONS.push(Math.min(1, (cycle + i / BAND_HUES.length) / 4));
  }
}

const CREAM = '#F7F3EA';
const CREAM_MUTED = '#C9BFAB';
const HONEY = '#F5C33B';

export type UpcomingBill = { due: string; cents: number };

export type HoloCardProps = {
  name: string;
  closingDay: number;
  dueDay: number;
  /** Vencimento e valor da próxima fatura. */
  nextDue: string;
  nextBillCents: number;
  /** Soma de tudo que ainda vai ser cobrado (todas as faturas em aberto). */
  usedCents: number;
  limitCents: number | null;
  /** Próximas faturas, da que vence antes para a que vence depois. */
  upcoming: UpcomingBill[];
};

export function HoloCard(props: HoloCardProps) {
  const reduceMotion = useReducedMotion();
  const frameRef = useRef<ComponentRef<typeof View>>(null);
  const rect = useRef({ x: 0, y: 0, width: 1, height: 1 });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [flipped, setFlipped] = useState(false);

  // Posição do dedo sobre o cartão, 0..1 (0,5 = centro).
  const px = useSharedValue(0.5);
  const py = useSharedValue(0.5);
  const holo = useSharedValue(HOLO_REST);
  const scale = useSharedValue(1);
  const flip = useSharedValue(0);

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize({ width, height });
  };

  // Dedo (ou mouse) sobre o cartão agora? Evita reinclinar depois que ele saiu.
  const active = useRef(false);
  const track = (x: number, y: number) => {
    if (!active.current) return;
    const r = rect.current;
    px.value = withSpring(Math.min(1, Math.max(0, (x - r.x) / r.width)), SPRING);
    py.value = withSpring(Math.min(1, Math.max(0, (y - r.y) / r.height)), SPRING);
    holo.value = withSpring(1, HOLO_SPRING);
    scale.value = withSpring(PRESS_SCALE, SPRING);
  };
  // Mede o cartão na tela antes de acompanhar o dedo (ele pode ter rolado).
  const begin = (x: number, y: number) => {
    active.current = true;
    frameRef.current?.measureInWindow((left: number, top: number, width: number, height: number) => {
      rect.current = { x: left, y: top, width: width || 1, height: height || 1 };
      track(x, y);
    });
  };
  const reset = () => {
    active.current = false;
    px.value = withSpring(0.5, SPRING);
    py.value = withSpring(0.5, SPRING);
    holo.value = withSpring(HOLO_REST, HOLO_SPRING);
    scale.value = withSpring(1, SPRING);
  };

  const toggle = () => {
    const next = flip.value < 90 ? 180 : 0;
    flip.value = reduceMotion ? next : withSpring(next, FLIP_SPRING);
    setFlipped(next === 180);
  };

  // Na web, eventos de ponteiro (mouse e toque); no celular, eventos de toque.
  // Nenhum dos dois "segura" o toque: arrastar para os lados inclina o cartão,
  // arrastar para cima/baixo rola a tela (e o cartão volta ao lugar).
  type WebPointer = { nativeEvent: { clientX: number; clientY: number; pointerType?: string } };
  const pointerHandlers =
    Platform.OS === 'web'
      ? {
          onPointerDown: (e: WebPointer) => begin(e.nativeEvent.clientX, e.nativeEvent.clientY),
          onPointerEnter: (e: WebPointer) => {
            if (e.nativeEvent.pointerType === 'mouse') begin(e.nativeEvent.clientX, e.nativeEvent.clientY);
          },
          onPointerMove: (e: WebPointer) => track(e.nativeEvent.clientX, e.nativeEvent.clientY),
          onPointerUp: (e: WebPointer) => {
            if (e.nativeEvent.pointerType !== 'mouse') reset();
          },
          onPointerLeave: reset,
          onPointerCancel: reset,
        }
      : {
          onTouchStart: (e: GestureResponderEvent) => begin(e.nativeEvent.pageX, e.nativeEvent.pageY),
          onTouchMove: (e: GestureResponderEvent) => track(e.nativeEvent.pageX, e.nativeEvent.pageY),
          onTouchEnd: reset,
          onTouchCancel: reset,
        };

  // O ponto sob o dedo "afunda", como num cartão de verdade.
  const tiltStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1200 },
      { rotateX: `${reduceMotion ? 0 : (0.5 - py.value) * 2 * MAX_TILT}deg` },
      { rotateY: `${reduceMotion ? 0 : (px.value - 0.5) * 2 * MAX_TILT}deg` },
      { scale: reduceMotion ? 1 : scale.value },
    ],
  }));

  const radius = (size.width / CARD_W_MM) * 3.5;
  const label = flipped
    ? `Verso do cartão ${props.name}. ${limitSummary(props)}. Toque para ver a frente.`
    : `Cartão ${props.name}. Próxima fatura ${formatBRL(props.nextBillCents)}, vence ${formatShortDate(props.nextDue)}. Fecha dia ${props.closingDay}, vence dia ${props.dueDay}. Toque para ver o verso.`;

  return (
    <View
      ref={frameRef}
      onLayout={onLayout}
      style={[{ width: '100%', aspectRatio: CARD_W_MM / CARD_H_MM }, WEB_PAN_Y]}
      {...pointerHandlers}>
      {size.width > 0 && (
        <Animated.View style={[{ flex: 1, borderRadius: radius }, tiltStyle]}>
          <Pressable
            onPress={toggle}
            accessibilityRole="button"
            accessibilityLabel={label}
            style={{ flex: 1, borderRadius: radius }}>
            <Face side="front" flip={flip} size={size} radius={radius} px={px} py={py} holo={holo}>
              <Front {...props} mm={size.width / CARD_W_MM} />
            </Face>
            <Face side="back" flip={flip} size={size} radius={radius} px={px} py={py} holo={holo}>
              <Back {...props} mm={size.width / CARD_W_MM} />
            </Face>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}

function limitSummary({ usedCents, limitCents }: HoloCardProps) {
  return limitCents ? `Limite usado ${formatBRL(usedCents)} de ${formatBRL(limitCents)}` : 'Sem limite cadastrado';
}

type FaceProps = {
  side: 'front' | 'back';
  flip: SharedValue<number>;
  size: { width: number; height: number };
  radius: number;
  px: SharedValue<number>;
  py: SharedValue<number>;
  holo: SharedValue<number>;
  children: ReactNode;
};

/** Uma face do cartão: material, conteúdo, foil e brilho. */
function Face({ side, flip, size, radius, px, py, holo, children }: FaceProps) {
  const isBack = side === 'back';
  // Ids únicos para os degradês do SVG (vários cartões na mesma tela).
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const { width: W, height: H } = size;
  // Raio da poça de luz: alcança o canto mais distante.
  const R = Math.hypot(W, H);

  // Cada face gira sozinha (o React Native não tem preserve-3d) e
  // troca de visibilidade na metade do giro.
  const faceStyle = useAnimatedStyle(() => {
    const angle = isBack ? flip.value - 180 : flip.value;
    const visible = isBack ? flip.value >= 90 : flip.value < 90;
    return {
      opacity: visible ? 1 : 0,
      transform: [{ perspective: 1200 }, { rotateY: `${angle}deg` }],
    };
  });
  const foilStyle = useAnimatedStyle(() => ({ opacity: holo.value * FX * FOIL_K }));
  const glareStyle = useAnimatedStyle(() => ({ opacity: holo.value * FX }));
  // Faixa com 3× o tamanho do cartão, deslizando com o dedo (como background-position).
  const bandStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -px.value * 2 * W }, { translateY: -py.value * 2 * H }],
  }));
  // Círculo de luz centrado no dedo.
  const spotStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: px.value * W - R }, { translateY: py.value * H - R }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          inset: 0,
          borderRadius: radius,
          overflow: 'hidden',
          backfaceVisibility: 'hidden',
          borderWidth: 1,
          borderColor: 'rgba(255, 224, 150, 0.16)',
          boxShadow: '0 22px 44px -14px rgba(0, 0, 0, 0.75), 0 4px 14px rgba(0, 0, 0, 0.35)',
        },
        faceStyle,
      ]}>
      {/* Material: titânio escuro e quente, com luz entrando pelo canto */}
      <LinearGradient
        colors={isBack ? ['#211B11', '#15120C', '#1E180F'] : ['#2E2515', '#17130C', '#261E10']}
        locations={[0, 0.55, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ position: 'absolute', inset: 0 }}
      />
      <View
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: radius,
          boxShadow: 'inset 0 1px 0 rgba(255, 236, 179, 0.28), inset 0 0 40px rgba(245, 195, 59, 0.06)',
        }}
      />

      {children}

      {/* Foil "Fragmentos" */}
      <Animated.View style={[{ position: 'absolute', inset: 0, isolation: 'isolate', mixBlendMode: 'screen' }, foilStyle]}>
        <Image source={SHARDS} resizeMode="cover" style={{ position: 'absolute', width: W, height: H }} />
        <Animated.View
          style={[{ position: 'absolute', left: 0, top: 0, width: W * 3, height: H * 3, mixBlendMode: 'difference' }, bandStyle]}>
          <LinearGradient
            colors={BAND_COLORS as [string, string, ...string[]]}
            locations={BAND_LOCATIONS as [number, number, ...number[]]}
            start={{ x: 0.05, y: 0 }}
            end={{ x: 0.95, y: 1 }}
            style={{ flex: 1 }}
          />
        </Animated.View>
        {/* Poça de luz: multiplica por branco perto do dedo e por preto longe dele */}
        <Animated.View
          style={[{ position: 'absolute', left: 0, top: 0, width: R * 2, height: R * 2, mixBlendMode: 'multiply' }, spotStyle]}>
          <Svg width={R * 2} height={R * 2}>
            <Defs>
              <RadialGradient id={`spot${id}`} cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="#FFFFFF" />
                <Stop offset="0.22" stopColor="#8A8A8A" />
                <Stop offset="0.5" stopColor="#000000" />
              </RadialGradient>
            </Defs>
            <Rect width={R * 2} height={R * 2} fill={`url(#spot${id})`} />
          </Svg>
        </Animated.View>
      </Animated.View>

      {/* Brilho que acompanha o dedo */}
      <Animated.View
        style={[{ position: 'absolute', left: 0, top: 0, width: R * 2, height: R * 2 }, spotStyle, glareStyle]}>
        <Svg width={R * 2} height={R * 2}>
          <Defs>
            <RadialGradient id={`glare${id}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.28} />
              <Stop offset="0.3" stopColor="#FFFFFF" stopOpacity={0.06} />
              <Stop offset="0.6" stopColor="#FFFFFF" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={R * 2} height={R * 2} fill={`url(#glare${id})`} />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

type SideProps = HoloCardProps & { mm: number };

/** Texto do cartão: tamanhos em "milímetros do cartão", para escalar junto com ele. */
function CardText({ mm, size, style, children, ...rest }: { mm: number; size: number; style?: TextStyle; children: ReactNode; numberOfLines?: number }) {
  return (
    <Text
      allowFontScaling={false}
      style={[{ fontFamily: 'Geist_500Medium', fontSize: size * mm, lineHeight: size * mm * 1.3, color: CREAM }, style]}
      {...rest}>
      {children}
    </Text>
  );
}

function Front({ name, closingDay, dueDay, nextDue, nextBillCents, mm }: SideProps) {
  return (
    <View style={{ flex: 1, paddingHorizontal: 6 * mm, paddingTop: 5 * mm, paddingBottom: 5 * mm, justifyContent: 'space-between' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 3 * mm }}>
        <CardText mm={mm} size={4.4} numberOfLines={1} style={{ flex: 1, fontFamily: 'Geist_600SemiBold', letterSpacing: -0.1 * mm }}>
          {name}
        </CardText>
        <CardText mm={mm} size={2.6} style={{ fontFamily: 'Geist_600SemiBold', color: HONEY, letterSpacing: 0.5 * mm }}>
          HEIDRUN
        </CardText>
      </View>

      <Chip mm={mm} />

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 3 * mm }}>
        <View style={{ flexShrink: 1 }}>
          <CardText mm={mm} size={2.6} style={{ color: CREAM_MUTED }}>
            Próxima fatura · vence {formatShortDate(nextDue)}
          </CardText>
          <CardText mm={mm} size={7.2} numberOfLines={1} style={{ fontFamily: 'Sora_600SemiBold', letterSpacing: -0.25 * mm, fontVariant: ['tabular-nums'] }}>
            {formatBRL(nextBillCents)}
          </CardText>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <CardText mm={mm} size={2.4} style={{ color: CREAM_MUTED }}>
            fecha dia {closingDay}
          </CardText>
          <CardText mm={mm} size={2.4} style={{ color: CREAM_MUTED }}>
            vence dia {dueDay}
          </CardText>
        </View>
      </View>
    </View>
  );
}

function Back({ usedCents, limitCents, upcoming, mm }: SideProps) {
  const ratio = limitCents ? Math.min(usedCents / limitCents, 1) : 0;
  const bills = upcoming.slice(0, 3);

  return (
    <View style={{ flex: 1 }}>
      {/* Tarja magnética */}
      <View style={{ marginTop: 5 * mm, height: 8 * mm, backgroundColor: '#0A0907' }} />

      <View style={{ flex: 1, paddingHorizontal: 6 * mm, paddingTop: 3.5 * mm, paddingBottom: 4 * mm, gap: 2.6 * mm }}>
        {limitCents ? (
          <View style={{ gap: 1.2 * mm }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <CardText mm={mm} size={2.5} style={{ color: CREAM_MUTED }}>
                Limite usado
              </CardText>
              <CardText mm={mm} size={2.5} style={{ fontVariant: ['tabular-nums'] }}>
                {formatBRL(usedCents)} de {formatBRL(limitCents)}
              </CardText>
            </View>
            <View style={{ height: 1.4 * mm, borderRadius: mm, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
              <View
                style={{ width: `${ratio * 100}%`, height: '100%', borderRadius: mm, backgroundColor: ratio > 0.8 ? '#F07D6E' : HONEY }}
              />
            </View>
          </View>
        ) : (
          <CardText mm={mm} size={2.5} style={{ color: CREAM_MUTED }}>
            Sem limite cadastrado · {formatBRL(usedCents)} em aberto
          </CardText>
        )}

        <View style={{ gap: 0.6 * mm }}>
          <CardText mm={mm} size={2.5} style={{ color: CREAM_MUTED }}>
            Próximas faturas
          </CardText>
          {bills.length === 0 ? (
            <CardText mm={mm} size={2.8}>
              Nada em aberto
            </CardText>
          ) : (
            bills.map((bill) => (
              <View key={bill.due} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <CardText mm={mm} size={2.8}>
                  vence {formatShortDate(bill.due)}
                </CardText>
                <CardText mm={mm} size={2.8} style={{ fontFamily: 'Sora_600SemiBold', fontVariant: ['tabular-nums'] }}>
                  {formatBRL(bill.cents)}
                </CardText>
              </View>
            ))
          )}
        </View>
      </View>
    </View>
  );
}

/** Chip EMV desenhado (dourado, combina com o mel do app). */
function Chip({ mm }: { mm: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const w = 10.5 * mm;
  const h = 8 * mm;
  return (
    <Svg width={w} height={h} viewBox="0 0 105 80">
      <Defs>
        <SvgLinearGradient id={`chip${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#F7D57A" />
          <Stop offset="0.5" stopColor="#C9962E" />
          <Stop offset="1" stopColor="#EBC060" />
        </SvgLinearGradient>
      </Defs>
      <Rect x="1" y="1" width="103" height="78" rx="12" fill={`url(#chip${id})`} />
      <Rect x="1" y="1" width="103" height="78" rx="12" fill="none" stroke="rgba(90,60,10,0.45)" strokeWidth="2" />
      {/* Contatos */}
      <Rect x="36" y="1" width="2" height="78" fill="rgba(90,60,10,0.4)" />
      <Rect x="67" y="1" width="2" height="78" fill="rgba(90,60,10,0.4)" />
      <Rect x="1" y="26" width="35" height="2" fill="rgba(90,60,10,0.4)" />
      <Rect x="1" y="52" width="35" height="2" fill="rgba(90,60,10,0.4)" />
      <Rect x="69" y="26" width="35" height="2" fill="rgba(90,60,10,0.4)" />
      <Rect x="69" y="52" width="35" height="2" fill="rgba(90,60,10,0.4)" />
      <Rect x="36" y="20" width="33" height="40" rx="6" fill="none" stroke="rgba(90,60,10,0.4)" strokeWidth="2" />
    </Svg>
  );
}
