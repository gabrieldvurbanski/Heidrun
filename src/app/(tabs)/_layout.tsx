import { useEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import { House, Lightbulb, PiggyBank, Settings } from 'lucide-react-native';

import { FloatingTabBar, NewEntryButton, TabBarButton } from '@/components/tab-bar';
import { useMaterializeRecurring } from '@/features/finance/api';

/**
 * Abas principais: Início, Investimentos, "+", Dicas e Configurações.
 * Na barra os nomes são curtos ("Investir", "Ajustes"): os completos não cabem em 5 abas.
 * Extrato, Relatórios e o resto ficam nos atalhos da tela inicial.
 */
export default function TabsLayout() {
  // Marca o conteúdo das telas como "alvo" do desfoque da barra (exigência do Android).
  const screensRef = useRef<ComponentRef<typeof View>>(null);

  // Ao abrir o app: lança as contas fixas que venceram desde a última vez.
  const { mutate: materializeRecurring } = useMaterializeRecurring();
  useEffect(() => materializeRecurring(), [materializeRecurring]);

  return (
    <Tabs>
      <BlurTargetView ref={screensRef} style={{ flex: 1 }}>
        {/*
          O TabSlot vem com "flexShrink: 0" (cresce até o tamanho do conteúdo).
          Na web isso fazia a tela ficar mais alta que o celular e a rolagem não funcionava.
          `flex: 1` + `minHeight: 0` limita a área das abas à altura da tela.
        */}
        <TabSlot style={{ flex: 1, minHeight: 0 }} />
      </BlurTargetView>
      <TabList asChild>
        <FloatingTabBar blurTarget={screensRef}>
          <TabTrigger name="index" href="/" asChild>
            <TabBarButton icon={House} label="Início" />
          </TabTrigger>
          <TabTrigger name="investimentos" href="/investimentos" asChild>
            <TabBarButton icon={PiggyBank} label="Investir" fullLabel="Investimentos" />
          </TabTrigger>
          <NewEntryButton />
          <TabTrigger name="dicas" href="/dicas" asChild>
            <TabBarButton icon={Lightbulb} label="Dicas" />
          </TabTrigger>
          <TabTrigger name="ajustes" href="/ajustes" asChild>
            <TabBarButton icon={Settings} label="Ajustes" fullLabel="Configurações" />
          </TabTrigger>
        </FloatingTabBar>
      </TabList>
    </Tabs>
  );
}
