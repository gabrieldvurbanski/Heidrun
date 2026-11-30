import { ScrollView, View } from 'react-native';
import { router, type Href } from 'expo-router';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChartPie,
  CreditCard,
  ReceiptText,
  Repeat,
  Settings,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';

import { IconButton } from '@/components/ui/icon-button';

type Shortcut = { icon: LucideIcon; label: string; href: Href };

/**
 * Atalhos da tela inicial, numa fileira que rola para o lado.
 * Ordem: primeiro o que se faz todo dia (registrar), depois consultar, por fim configurar.
 */
const SHORTCUTS: Shortcut[] = [
  { icon: ArrowUpRight, label: 'Gasto', href: '/novo-lancamento' },
  { icon: ArrowDownLeft, label: 'Entrada', href: { pathname: '/novo-lancamento', params: { tipo: 'entrada' } } },
  { icon: ReceiptText, label: 'Extrato', href: '/transacoes' },
  { icon: Target, label: 'Orçamento', href: '/orcamento' },
  { icon: ChartPie, label: 'Relatórios', href: '/relatorios' },
  { icon: CreditCard, label: 'Cartões', href: '/cartoes' },
  { icon: Wallet, label: 'Recebimentos', href: '/recebimentos' },
  { icon: Repeat, label: 'Contas fixas', href: '/contas-fixas' },
  { icon: Settings, label: 'Configurações', href: '/ajustes' },
];

export function QuickActions() {
  return (
    // -mx-5: a fileira vai até a borda da tela, e o atalho
    // cortado no canto direito mostra que dá para rolar.
    <View className="-mx-5">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 12 }}>
        {SHORTCUTS.map((shortcut) => (
          <IconButton
            key={shortcut.label}
            icon={shortcut.icon}
            label={shortcut.label}
            showLabel
            className="w-[84px]"
            onPress={() => router.push(shortcut.href)}
          />
        ))}
      </ScrollView>
    </View>
  );
}
