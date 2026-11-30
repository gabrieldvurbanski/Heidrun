import { ChartPie } from 'lucide-react-native';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';

export default function RelatoriosScreen() {
  return (
    <Screen>
      <AppText variant="title">Relatórios</AppText>
      <EmptyState
        icon={ChartPie}
        title="Relatórios detalhados"
        description="Na Fase 2 chegam a evolução mês a mês, os filtros por conta e a exportação em CSV."
      />
    </Screen>
  );
}
