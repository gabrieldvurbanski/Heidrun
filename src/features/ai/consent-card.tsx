import { useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { Check, ChevronDown, ChevronUp, ShieldCheck, X } from 'lucide-react-native';

import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { PrimaryButton } from '@/components/ui/primary-button';
import { useTheme } from '@/theme/theme-provider';
import { AI_DAILY_LIMIT } from './api';
import type { AiSummary } from './summary';

const SENT = [
  'Renda, orçamento e gastos por categoria (com a média dos últimos meses)',
  'Faturas e parcelas (os cartões aparecem como "Cartão 1", "Cartão 2")',
  'Saldos e metas das caixinhas e aplicações',
  'Sua etapa e as dicas que o app já mostrou',
];
const NOT_SENT = ['Seu nome, e-mail e data de nascimento', 'A descrição de cada gasto', 'O nome dos cartões'];

// Fonte de largura fixa: aqui é dado de verdade (o JSON enviado), não enfeite.
const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

type ConsentCardProps = { summary: AiSummary | null; loading: boolean; onAccept: () => void };

/** Antes do primeiro uso: explica o que vai para a IA e pede autorização. */
export function ConsentCard({ summary, loading, onAccept }: ConsentCardProps) {
  const { colors } = useTheme();
  const [showJson, setShowJson] = useState(false);

  return (
    <View className="gap-5">
      <Glass tint="amber" className="gap-3 p-5">
        <View className="flex-row items-center gap-2">
          <ShieldCheck size={18} color={colors.primary} strokeWidth={2} />
          <AppText variant="heading">Antes de começar</AppText>
        </View>
        <AppText style={{ color: '#E6DABD' }}>
          O assistente usa uma inteligência artificial (Claude, da Anthropic) para responder com base nos seus números.
          A cada pergunta, o app envia um resumo deles, e só isso.
        </AppText>
      </Glass>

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
        {showJson ? <ChevronUp size={16} color={colors.primary} /> : <ChevronDown size={16} color={colors.primary} />}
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
