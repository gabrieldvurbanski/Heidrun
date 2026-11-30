import { View } from 'react-native';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Target } from 'lucide-react-native';

import { IconButton } from '@/components/ui/icon-button';

/** Atalhos principais. Na Fase 1 cada um abre o formulário correspondente. */
export function QuickActions() {
  return (
    <View className="flex-row justify-between px-1">
      <IconButton icon={ArrowDownLeft} label="Entrada" showLabel />
      <IconButton icon={ArrowUpRight} label="Saída" showLabel />
      <IconButton icon={ArrowLeftRight} label="Transferir" showLabel />
      <IconButton icon={Target} label="Metas" showLabel />
    </View>
  );
}
