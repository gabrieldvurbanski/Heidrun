import { View } from 'react-native';
import { router } from 'expo-router';
import { ArrowDownLeft, ArrowUpRight, ReceiptText, Target } from 'lucide-react-native';

import { IconButton } from '@/components/ui/icon-button';

/** Atalhos principais. "Gasto" vem primeiro: é o registro mais frequente. */
export function QuickActions() {
  return (
    <View className="flex-row justify-between px-2">
      <IconButton icon={ArrowUpRight} label="Gasto" showLabel onPress={() => router.push('/novo-lancamento')} />
      <IconButton
        icon={ArrowDownLeft}
        label="Entrada"
        showLabel
        onPress={() => router.push({ pathname: '/novo-lancamento', params: { tipo: 'entrada' } })}
      />
      <IconButton icon={ReceiptText} label="Extrato" showLabel onPress={() => router.push('/transacoes')} />
      <IconButton icon={Target} label="Orçamento" showLabel onPress={() => router.push('/ajustes')} />
    </View>
  );
}
