import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeOutUp, SlideInUp } from 'react-native-reanimated';
import { CheckCircle2 } from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import { glass, palette } from '@/theme/palette';
import { useTheme } from '@/theme/theme-provider';
import { onToast, type Toast } from './toast';

const SHOW_MS = 3200;
const SHOW_WITH_ACTION_MS = 5500; // mais tempo quando dá para "Desfazer"

/** Mostra um aviso por vez no topo; some sozinho. Fica no layout raiz. */
export function ToastHost() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [toast, setToast] = useState<(Toast & { id: number }) | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setToast(null);
  }, []);

  useEffect(
    () =>
      onToast((next) => {
        if (timer.current) clearTimeout(timer.current);
        setBusy(false);
        setToast({ ...next, id: Date.now() });
        AccessibilityInfo.announceForAccessibility(next.message);
        timer.current = setTimeout(hide, next.action ? SHOW_WITH_ACTION_MS : SHOW_MS);
      }),
    [hide],
  );

  if (!toast) return null;

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: insets.top + 8,
        alignItems: 'center',
      }}>
      {/* O Animated.View só anima; o visual fica no View de dentro (no navegador, classes não pegam no Animated.View). */}
      <Animated.View
        key={toast.id}
        entering={SlideInUp.duration(320)}
        exiting={FadeOutUp.duration(220)}
        style={{ width: '100%', maxWidth: 520, paddingHorizontal: 16 }}>
        <View
          accessibilityLiveRegion="polite"
          className="flex-row items-center gap-3 rounded-2xl px-4 py-3"
          style={{
            backgroundColor: palette.surface,
            borderWidth: 1,
            borderColor: glass.border,
            boxShadow: '0 10px 30px rgba(110, 80, 20, 0.18)',
          }}>
          <CheckCircle2 size={20} color={colors.income} strokeWidth={2.4} />
          <AppText className="flex-1" numberOfLines={2}>
            {toast.message}
          </AppText>
          {toast.action && (
            <Pressable
              disabled={busy}
              onPress={async () => {
                const pressedId = toast.id;
                setBusy(true);
                try {
                  await toast.action?.onPress();
                } finally {
                  // Fecha só este aviso: a ação pode ter mostrado outro (ex.: "Pronto, desfeito.").
                  setToast((current) => (current?.id === pressedId ? null : current));
                  setBusy(false);
                }
              }}
              accessibilityRole="button"
              hitSlop={8}
              className="min-h-[36px] justify-center px-1 active:opacity-70">
              <AppText variant="label" tone="primary" className="font-sans-semibold">
                {busy ? '…' : toast.action.label}
              </AppText>
            </Pressable>
          )}
        </View>
      </Animated.View>
    </View>
  );
}
