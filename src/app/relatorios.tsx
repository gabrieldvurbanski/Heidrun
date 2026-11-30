import { ChartPie } from 'lucide-react-native';

import { EmptyState } from '@/components/empty-state';
import { Screen, ScreenHeader } from '@/components/screen';

export default function RelatoriosScreen() {
  return (
    <Screen stacked>
      <ScreenHeader title="Relatórios" />
      <EmptyState
        icon={ChartPie}
        title="Relatórios detalhados"
        description="Na Fase 2 chegam a evolução mês a mês, os filtros por conta e a exportação em CSV."
      />
    </Screen>
  );
}
