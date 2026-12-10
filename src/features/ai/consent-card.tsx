import { useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { Check, ChevronDown, ChevronUp, X } from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { PrimaryButton } from '@/components/ui/primary-button';
import { HeidiIntro } from '@/features/heidi/heidi-intro';
import { useTheme } from '@/theme/theme-provider';
import { AI_DAILY_LIMIT } from './api';
import type { AiSummary } from './summary';

import { palette } from '@/theme/palette';
const SENT = [
  'Renda, orçamento e gastos por categoria (com a média dos últimos meses)',
  'Faturas e parcelas dos cartões',
  'Saldos e metas das caixinhas e aplicações',
  'Os nomes das suas categorias, contas e cartões (para a Heidi propor registros)',
  'Sua etapa e as dicas que o app já mostrou',
];
const NOT_SENT = [
  'Seu nome, e-mail e data de nascimento',
  'A descrição de cada gasto já registrado',
  'Saldos e números das contas no banco',
];

// Fonte de largura fixa: aqui é dado de verdade (o JSON enviado), não enfeite.
const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

type ConsentCardProps = {
  summary: AiSummary | null;
  loading: boolean;
  onAccept: () => void;
  /** A pessoa já tinha autorizado uma versão anterior: mostra o que mudou. */
  updated?: boolean;
};

/** Antes do primeiro uso (ou quando muda o que é enviado): explica o que vai para a IA e pede autorização. */
export function ConsentCard({ summary, loading, onAccept, updated = false }: ConsentCardProps) {
  const { colors } = useTheme();
  const [showJson, setShowJson] = useState(false);

  return (
    <View className="gap-5">
      <Glass tint="amber" className="items-center gap-3 p-5">
        {/* Primeira vez que a pessoa conhece a Heidi: ela entra trotando e dá um pulinho. */}
        <HeidiIntro height={120} />
        <AppText variant="heading" className="text-center">
          Oi! Eu sou a Heidi
        </AppText>
        <AppText style={{ color: palette.onAmberMuted }} className="text-center">
          Sou uma inteligência artificial (Claude, da Anthropic) e respondo com base nos seus números. Antes de começar: a
          cada pergunta, o app me envia um resumo deles, e só isso.
        </AppText>
      </Glass>

      {updated && (
        <Glass radius={20} className="gap-1.5 px-4 py-3">
          <AppText variant="label" tone="primary" className="font-sans-semibold">
            O que mudou
          </AppText>
          <AppText>
            Agora posso propor registros para você: um gasto, uma entrada, uma caixinha nova, guardar dinheiro ou ajustar o
            orçamento. Para isso, o resumo passa a levar os nomes das suas categorias, contas e cartões.
          </AppText>
        </Glass>
      )}

      <View className="gap-2">
        <AppText variant="label" tone="muted">
          O que eu posso fazer
        </AppText>
        <AppText>
          Responder dúvidas e analisar o seu mês. E, quando você pedir (“gastei 45 no mercado”, “guarda 200 na reserva”), eu
          monto o registro e você confere: só é salvo se você tocar em Confirmar.
        </AppText>
      </View>

      <View className="gap-2">
        <AppText variant="label" tone="muted">
          O que vai no resumo
        </AppText>
        {SENT.map((item) => (
          <View key={item} className="flex-row gap-2">
            <Check size={16} color={colors.income} strokeWidth={2.5} style={{ marginTop: 3 }} />
            <AppText className="flex-1">{item}</AppText>
          </View>
        ))}
      </View>

      <View className="gap-2">
        <AppText variant="label" tone="muted">
          O que nunca vai
        </AppText>
        {NOT_SENT.map((item) => (
          <View key={item} className="flex-row gap-2">
            <X size={16} color={colors.expense} strokeWidth={2.5} style={{ marginTop: 3 }} />
            <AppText className="flex-1">{item}</AppText>
          </View>
        ))}
      </View>

      <AppText variant="caption" tone="muted">
        Limite de {AI_DAILY_LIMIT} perguntas por dia. A conversa não fica salva no app; a análise do mês fica guardada só neste
        aparelho. As respostas são educação financeira, não recomendação de investimento.
      </AppText>

      <Pressable
        onPress={() => setShowJson((value) => !value)}
        accessibilityRole="button"
        accessibilityState={{ expanded: showJson }}
        className="min-h-[36px] flex-row items-center gap-1 self-start active:opacity-70">
        <AppText variant="label" tone="primary" className="font-sans-semibold">
          {showJson ? 'Esconder o resumo' : 'Ver exatamente o que é enviado'}
        </AppText>
        {showJson ? <ChevronUp size={16} color={colors.primaryStrong} /> : <ChevronDown size={16} color={colors.primaryStrong} />}
      </Pressable>
      {showJson && (
        <Glass radius={16} className="p-3">
          <ScrollView style={{ maxHeight: 320 }} nestedScrollEnabled>
            <AppText selectable style={{ fontFamily: MONO, fontSize: 11, lineHeight: 16, color: colors.inkMuted }}>
              {summary ? JSON.stringify(summary, null, 2) : 'Carregando seus números…'}
            </AppText>
          </ScrollView>
        </Glass>
      )}

      <View className="gap-2">
        <PrimaryButton label="Autorizar e começar" onPress={onAccept} loading={loading} />
        <AppText variant="caption" tone="muted" className="text-center">
          Dá para revogar quando quiser em Ajustes.
        </AppText>
      </View>
    </View>
  );
}
