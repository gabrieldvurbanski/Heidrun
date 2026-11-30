import { Pressable, View } from 'react-native';
import { Link } from 'expo-router';
import type { TabListProps, TabTriggerSlotProps } from 'expo-router/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plus, type LucideIcon } from 'lucide-react-native';

import { useTheme } from '@/theme/theme-provider';
import { AppText } from './ui/app-text';

/** Espaço que as telas reservam no fim da rolagem para a barra não cobrir conteúdo. */
export const TAB_BAR_SPACE = 112;

/**
 * Barra de abas flutuante em formato de pílula.
 * Fica escura nos dois modos para destacar o amarelo do item ativo.
 */
export function FloatingTabBar({ children, style, ...props }: TabListProps) {
  const insets = useSafeAreaInsets();
  const { mode } = useTheme();

  return (
    <View
      {...props}
      pointerEvents="box-none"
      className="absolute inset-x-0 bottom-0 items-center px-4"
      // O TabList injeta um estilo de linha; forçamos coluna centralizada depois dele.
      style={[style, { flexDirection: 'column', alignItems: 'center', paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View
        className={
          mode === 'light'
            ? 'w-full max-w-[440px] flex-row items-center justify-between rounded-full bg-ink px-2 py-2'
            : 'w-full max-w-[440px] flex-row items-center justify-between rounded-full border border-border bg-surface-muted px-2 py-2'
        }
        style={{
          shadowColor: '#000',
          shadowOpacity: 0.18,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
          elevation: 10,
        }}>
        {children}
      </View>
    </View>
  );
}

// `ref` fica fora da tipagem porque o tipo do Expo Router ainda diverge do React Native 0.88.
// Em tempo de execução ele continua sendo repassado normalmente pelo `...props`.
type TabBarButtonProps = Omit<TabTriggerSlotProps, 'ref'> & { icon: LucideIcon; label: string };

/** Um item da barra. O `TabTrigger` injeta `isFocused` e o `onPress` automaticamente. */
export function TabBarButton({ icon: Icon, label, isFocused, ...props }: TabBarButtonProps) {
  const { colors } = useTheme();
  const inactiveColor = '#A39D90';

  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      className="min-h-[52px] flex-1 active:opacity-70">
      <View className="flex-1 flex-col items-center justify-center gap-1">
        <Icon size={22} strokeWidth={isFocused ? 2.25 : 1.75} color={isFocused ? colors.primary : inactiveColor} />
        <AppText
          variant="caption"
          numberOfLines={1}
          className="font-sans-semibold text-[10px]"
          style={{ color: isFocused ? colors.primary : inactiveColor }}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

/** Botão central "+" que abre o cadastro de um novo lançamento. */
export function NewEntryButton() {
  const { colors } = useTheme();

  return (
    <Link href="/novo-lancamento" asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Novo lançamento"
        className="mx-1 h-14 w-14 items-center justify-center rounded-full bg-primary active:scale-95">
        <Plus size={26} strokeWidth={2.5} color={colors.onPrimary} />
      </Pressable>
    </Link>
  );
}
