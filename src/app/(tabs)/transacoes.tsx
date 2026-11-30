import { ReceiptText } from 'lucide-react-native';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';

export default function ExtratoScreen() {
  return (
    <Screen>
      <AppText variant="title">Extrato</AppText>
      <EmptyState
        icon={ReceiptText}
        title="Seus lançamentos vão aparecer aqui"
        description="Na Fase 1 você vai cadastrar, editar e filtrar entradas e saídas."
      />
    </Screen>
  );
}
