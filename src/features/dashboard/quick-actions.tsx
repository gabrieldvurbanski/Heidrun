import { View } from 'react-native';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Target } from 'lucide-react-native';

import { IconButton } from '@/components/ui/icon-button';

/** Atalhos principais. "Gasto" vem primeiro: é o registro mais frequente. */
export function QuickActions() {
  return (
    <View className="flex-row justify-between px-2">
      <IconButton icon={ArrowUpRight} label="Gasto" showLabel />
      <IconButton icon={ArrowDownLeft} label="Entrada" showLabel />
      <IconButton icon={ArrowLeftRight} label="Transferir" showLabel />
      <IconButton icon={Target} label="Metas" showLabel />
    </View>
  );
}
