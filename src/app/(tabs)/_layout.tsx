import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import { ChartPie, House, Lightbulb, ReceiptText } from 'lucide-react-native';

import { FloatingTabBar, NewEntryButton, TabBarButton } from '@/components/tab-bar';

/**
 * Abas principais. Cada <TabTrigger> aponta para um arquivo desta pasta:
 * index.tsx, transacoes.tsx, relatorios.tsx e dicas.tsx.
 */
export default function TabsLayout() {
  return (
    <Tabs>
      <TabSlot />
      <TabList asChild>
        <FloatingTabBar>
          <TabTrigger name="index" href="/" asChild>
            <TabBarButton icon={House} label="Início" />
          </TabTrigger>
          <TabTrigger name="transacoes" href="/transacoes" asChild>
            <TabBarButton icon={ReceiptText} label="Extrato" />
          </TabTrigger>
          <NewEntryButton />
          <TabTrigger name="relatorios" href="/relatorios" asChild>
            <TabBarButton icon={ChartPie} label="Relatórios" />
          </TabTrigger>
          <TabTrigger name="dicas" href="/dicas" asChild>
            <TabBarButton icon={Lightbulb} label="Dicas" />
          </TabTrigger>
        </FloatingTabBar>
      </TabList>
    </Tabs>
  );
}
