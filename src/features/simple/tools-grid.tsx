import { Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import {
  ChartPie,
  CreditCard,
  FileUp,
  Lightbulb,
  PiggyBank,
  ReceiptText,
  Repeat,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import { glass } from '@/theme/palette';
import { useTheme } from '@/theme/theme-provider';

type Tool = { icon: LucideIcon; label: string; href: Href };

/** Tudo o que é mais avançado continua no app, mas fora do caminho do dia a dia. */
const TOOLS: Tool[] = [
  { icon: ReceiptText, label: 'Extrato', href: '/transacoes' },
  { icon: ChartPie, label: 'Relatórios', href: '/relatorios' },
  { icon: Target, label: 'Orçamento e limites', href: '/orcamento' },
  { icon: CreditCard, label: 'Cartões', href: '/cartoes' },
  { icon: Repeat, label: 'Contas fixas', href: '/contas-fixas' },
  { icon: Wallet, label: 'Recebimentos', href: '/recebimentos' },
  { icon: PiggyBank, label: 'Caixinhas e investimentos', href: '/investimentos' },
  { icon: Lightbulb, label: 'Dicas e Heidi', href: '/dicas' },
  { icon: FileUp, label: 'Importar extrato', href: '/importar' },
];

export function ToolsGrid() {
  const { colors } = useTheme();
  return (
    <View className="flex-row flex-wrap" style={{ marginHorizontal: -4 }}>
      {TOOLS.map((tool) => (
        <View key={tool.label} style={{ width: '33.333%', padding: 4 }}>
          <Pressable
            onPress={() => router.push(tool.href)}
            accessibilityRole="button"
            accessibilityLabel={tool.label}
            className="min-h-[88px] items-center justify-center gap-2 rounded-2xl px-2 py-3 active:scale-95"
            style={{ backgroundColor: glass.fill, borderWidth: 1, borderColor: glass.border }}>
            <tool.icon size={24} color={colors.primaryStrong} strokeWidth={2} />
            <AppText variant="caption" className="text-center font-sans-semibold" numberOfLines={2}>
              {tool.label}
            </AppText>
          </Pressable>
        </View>
      ))}
    </View>
  );
}
