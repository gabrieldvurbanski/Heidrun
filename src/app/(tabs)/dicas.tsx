import { Lightbulb } from 'lucide-react-native';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';

export default function DicasScreen() {
  return (
    <Screen>
      <AppText variant="title">Dicas</AppText>
      <EmptyState
        icon={Lightbulb}
        title="Dicas para o seu dinheiro"
        description="Na Fase 4 o app vai analisar seus gastos e sugerir onde economizar e como organizar o patrimônio."
      />
    </Screen>
  );
}
