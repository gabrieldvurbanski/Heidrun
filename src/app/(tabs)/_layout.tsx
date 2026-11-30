import { useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import { ChartPie, House, Lightbulb, ReceiptText } from 'lucide-react-native';

import { FloatingTabBar, NewEntryButton, TabBarButton } from '@/components/tab-bar';

/**
 * Abas principais. Cada <TabTrigger> aponta para um arquivo desta pasta:
 * index.tsx, transacoes.tsx, relatorios.tsx e dicas.tsx.
 */
export default function TabsLayout() {
  // Marca o conteúdo das telas como "alvo" do desfoque da barra (exigência do Android).
  const screensRef = useRef<ComponentRef<typeof View>>(null);

  return (
    <Tabs>
      <BlurTargetView ref={screensRef} style={{ flex: 1 }}>
        <TabSlot />
      </BlurTargetView>
      <TabList asChild>
        <FloatingTabBar blurTarget={screensRef}>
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
