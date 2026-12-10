import { useEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import { House, ReceiptText } from 'lucide-react-native';

import { FloatingTabBar, NewEntryButton, TabBarButton } from '@/components/tab-bar';
import { useMaterializeRecurring } from '@/features/finance/api';

/**
 * Modo simples: só três coisas na barra — Início, o "+" (Gastei) e Contas a pagar.
 * O resto (Investir, Dicas, Relatórios...) fica em Configurações > Mais ferramentas.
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
          <NewEntryButton />
          <TabTrigger name="contas" href="/contas" asChild>
            <TabBarButton icon={ReceiptText} label="Contas" fullLabel="Contas a pagar" />
          </TabTrigger>
        </FloatingTabBar>
      </TabList>
    </Tabs>
  );
}
