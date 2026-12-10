import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { ArrowUp, ChevronLeft } from 'lucide-react-native';

import { ErrorState, LoadingState } from '@/components/load-state';
import { TOP_GAP } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { IconButton } from '@/components/ui/icon-button';
import { PrimaryButton } from '@/components/ui/primary-button';
import { useSession } from '@/features/auth/session-provider';
import { ActionCard } from '@/features/ai/action-card';
import { historyNote, resolveAction, type ActionContext, type ActionStatus, type RawAction, type ResolvedAction } from '@/features/ai/actions';
import { AiText } from '@/features/ai/ai-text';
import {
  AI_DAILY_LIMIT,
  AssistantError,
  hasCurrentConsent,
  useAiUsageToday,
  useAskAssistant,
  useSetAiConsent,
  type ChatMessage,
} from '@/features/ai/api';
import { useRunHeidiAction } from '@/features/ai/run-action';
import { ConsentCard } from '@/features/ai/consent-card';
import { HeidiAvatar } from '@/features/ai/heidi-avatar';
import { buildAiSummary } from '@/features/ai/summary';
import { HeidiIntro } from '@/features/heidi/heidi-intro';
import { friendlyError, useAccounts, useCategories, useCreditCards, useSettings } from '@/features/finance/api';
import { useInvestmentMovements, useInvestments } from '@/features/investments/api';
import { balancesById } from '@/features/investments/summary';
import { useInsights } from '@/features/insights/use-insights';
import { formatMonthName, todayISO } from '@/lib/dates';
import { glass, palette } from '@/theme/palette';
import { useTheme } from '@/theme/theme-provider';

const SUGGESTIONS = [
  'Posso fazer uma compra de R$ 500 este mês?',
  'Onde dá para cortar gastos?',
  'Quanto guardar por mês para a reserva?',
  'Vale mais quitar o cartão ou guardar dinheiro?',
  'Gastei R$ 30 no almoço hoje',
];
const CREAM = palette.onAmberMuted;

type StoredAnalysis = { text: string; createdAt: string };

/** Uma proposta da Heidi na tela: o pedido original, a conferência do app e em que pé está. */
type UiAction = { raw: RawAction; resolved: ResolvedAction; status: ActionStatus; error?: string | null };
type UiMessage = ChatMessage & { actions?: UiAction[] };

/**
 * Só as últimas mensagens vão para a IA (começando por uma pergunta), para a conversa não crescer sem fim.
 * Nas respostas com propostas, vai junto uma linha dizendo o que a pessoa fez com cada uma.
 */
function recentHistory(messages: UiMessage[]): ChatMessage[] {
  const plain = messages.map(({ role, content, actions }) => ({
    role,
    content: actions?.length ? [content, ...actions.map((a) => historyNote(a.resolved, a.status))].join('\n') : content,
  }));
  const recent = plain.slice(-19);
  return recent[0]?.role === 'user' ? recent : recent.slice(1);
}

function errorText(error: unknown): string {
  return error instanceof AssistantError ? error.message : 'Algo deu errado. Tente de novo em instantes.';
}

/** Heidi, a cabrinha das finanças (assistente de IA): análise do mês + conversa, com base no resumo dos números. */
export default function HeidiScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { session } = useSession();
  const userId = session?.user.id;
  const settings = useSettings();
  const { input, plan, isReady, error, retry } = useInsights();
  const usage = useAiUsageToday();
  const consent = useSetAiConsent();
  const ask = useAskAssistant();
  const analysisAsk = useAskAssistant();
  const categories = useCategories();
  const accounts = useAccounts();
  const cards = useCreditCards();
  const investments = useInvestments();
  const movements = useInvestmentMovements();
  const runAction = useRunHeidiAction();

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [replies, setReplies] = useState(0); // a cada resposta nova, o avatar do topo dá um pulinho

  const today = todayISO();
  const monthName = formatMonthName(today).toLowerCase();
  const analysisKey = userId ? `heidrun:analise:${userId}:${today.slice(0, 7)}` : null;
  const [analysis, setAnalysis] = useState<StoredAnalysis | null>(null);

  // A análise do mês fica guardada só neste aparelho (não gasta pergunta para rever).
  useEffect(() => {
    if (!analysisKey) return;
    AsyncStorage.getItem(analysisKey)
      .then((raw) => setAnalysis(raw ? (JSON.parse(raw) as StoredAnalysis) : null))
      .catch(() => setAnalysis(null));
  }, [analysisKey]);

  // Nomes que a Heidi pode usar nas propostas (a pessoa autoriza o envio na tela de autorização).
  const actionNames =
    categories.data && accounts.data && cards.data
      ? { categories: categories.data, accounts: accounts.data, cards: cards.data }
      : undefined;
  const summary = input && plan ? buildAiSummary(input, plan, actionNames) : null;
  const consentAt = settings.data?.ai_consent_at;
  const hasConsent = hasCurrentConsent(consentAt);

  /** Os dados reais com que cada proposta é conferida (no momento em que chega e de novo ao confirmar). */
  const actionContext = (): ActionContext => ({
    today: todayISO(),
    categories: categories.data ?? [],
    accounts: accounts.data ?? [],
    cards: cards.data ?? [],
    investments: (investments.data ?? []).filter((inv) => !inv.archived_at),
    balances: balancesById(movements.data ?? []),
    budgetCents: settings.data?.monthly_budget_cents ?? null,
  });

  const updateAction = (messageIndex: number, actionIndex: number, change: Partial<UiAction>) =>
    setMessages((current) =>
      current.map((message, i) =>
        i === messageIndex && message.actions
          ? { ...message, actions: message.actions.map((a, j) => (j === actionIndex ? { ...a, ...change } : a)) }
          : message,
      ),
    );

  const confirmAction = async (messageIndex: number, actionIndex: number) => {
    const action = messages[messageIndex]?.actions?.[actionIndex];
    if (!action || !userId || action.status === 'running' || action.status === 'done') return;
    // Confere de novo com os dados de agora (algo pode ter mudado desde a proposta).
    const fresh = resolveAction(action.raw, actionContext());
    if (!fresh.ok) return updateAction(messageIndex, actionIndex, { resolved: fresh, status: 'invalid', error: null });
    updateAction(messageIndex, actionIndex, { resolved: fresh, status: 'running', error: null });
    try {
      await runAction(fresh.plan, userId);
      updateAction(messageIndex, actionIndex, { status: 'done' });
    } catch (err) {
      updateAction(messageIndex, actionIndex, { status: 'failed', error: friendlyError(err) });
    }
  };
  const left = remaining ?? (usage.data !== undefined ? Math.max(AI_DAILY_LIMIT - usage.data, 0) : null);
  const busy = ask.isPending || analysisAsk.isPending;

  const send = (text: string) => {
    const question = text.trim();
    if (!question || !summary || busy) return;
    const next: UiMessage[] = [...messages, { role: 'user', content: question }];
    setMessages(next);
    setDraft('');
    setChatError(null);
    ask.mutate(
      { mode: 'chat', summary, messages: recentHistory(next) },
      {
        onSuccess: (result) => {
          const context = actionContext();
          const actions = (result.actions ?? []).map((raw): UiAction => {
            const resolved = resolveAction(raw, context);
            return { raw, resolved, status: resolved.ok ? 'pending' : 'invalid' };
          });
          setMessages([...next, { role: 'assistant', content: result.reply, actions }]);
          setRemaining(result.remaining);
          setReplies((count) => count + 1);
        },
        onError: (err) => {
          // Devolve a pergunta para o campo, para dar para tentar de novo sem digitar tudo.
          setMessages(messages);
          setDraft(question);
          setChatError(errorText(err));
        },
      },
    );
  };

  const generateAnalysis = () => {
    if (!summary || busy || !analysisKey) return;
    analysisAsk.mutate(
      { mode: 'analise', summary },
      {
        onSuccess: (result) => {
          const stored = { text: result.reply, createdAt: new Date().toISOString() };
          setAnalysis(stored);
          setRemaining(result.remaining);
          setReplies((count) => count + 1);
          AsyncStorage.setItem(analysisKey, JSON.stringify(stored)).catch(() => {});
        },
      },
    );
  };

  const loading = settings.isPending || !isReady || categories.isPending || accounts.isPending || cards.isPending;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => messages.length && scrollRef.current?.scrollToEnd({ animated: true })}
        contentContainerStyle={{ paddingTop: insets.top + TOP_GAP, paddingBottom: 24 }}>
        <View className="w-full max-w-[520px] gap-6 self-center px-5">
          <View className="flex-row items-center gap-3">
            <IconButton
              icon={ChevronLeft}
              label="Voltar"
              size="sm"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/dicas'))}
            />
            <HeidiAvatar size={48} thinking={busy} hopKey={replies} />
            <View className="flex-1">
              <AppText variant="title">Heidi</AppText>
              <AppText variant="caption" tone="muted">
                sua cabrinha das finanças
              </AppText>
            </View>
          </View>

          {error || settings.error ? (
            <ErrorState message={friendlyError(error ?? settings.error)} onRetry={retry} />
          ) : loading ? (
            <LoadingState />
          ) : !hasConsent ? (
            <ConsentCard
              updated={Boolean(consentAt)}
              summary={summary}
              loading={consent.isPending}
              onAccept={() => userId && consent.mutate({ userId, allowed: true })}
            />
          ) : (
            <>
              {/* Análise do mês */}
              <Glass tint="amber" className="gap-3 p-5">
                <View className="flex-row items-center gap-2.5">
                  <HeidiAvatar size={28} thinking={analysisAsk.isPending} />
                  <AppText variant="heading">A Heidi analisa {monthName}</AppText>
                </View>
                {analysis ? (
                  <>
                    <AiText text={analysis.text} color={CREAM} />
                    <AppText variant="caption" style={{ color: CREAM }}>
                      Gerada em {new Date(analysis.createdAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                    </AppText>
                  </>
                ) : (
                  <AppText style={{ color: CREAM }}>
                    O que foi bem, o que pede atenção e os 3 próximos passos, com base nos seus números deste mês.
                  </AppText>
                )}
                {analysisAsk.error && <AppText tone="expense">{errorText(analysisAsk.error)}</AppText>}
                <PrimaryButton
                  label={analysis ? 'Gerar de novo (usa 1 pergunta)' : 'Gerar análise do mês (usa 1 pergunta)'}
                  variant={analysis ? 'ghost' : 'primary'}
                  onPress={generateAnalysis}
                  loading={analysisAsk.isPending}
                  disabled={busy || left === 0}
                />
              </Glass>

              {/* Conversa */}
              <View className="gap-3">
                <AppText variant="heading">Pergunte à Heidi</AppText>
                {messages.length === 0 && (
                  <View className="items-center">
                    <HeidiIntro height={104} />
                    <AppText tone="muted" className="text-center">
                      Pode perguntar o que quiser sobre o seu dinheiro. Ou comece por uma destas:
                    </AppText>
                  </View>
                )}
                {messages.length === 0 && (
                  <View className="flex-row flex-wrap gap-2">
                    {SUGGESTIONS.map((suggestion) => (
                      <Pressable
                        key={suggestion}
                        onPress={() => send(suggestion)}
                        disabled={busy || left === 0}
                        accessibilityRole="button"
                        className="rounded-2xl border px-3 py-2 active:opacity-70"
                        style={{ borderColor: 'rgba(245,195,59,0.35)', backgroundColor: 'rgba(245,195,59,0.06)' }}>
                        <AppText variant="label" style={{ color: CREAM }}>
                          {suggestion}
                        </AppText>
                      </Pressable>
                    ))}
                  </View>
                )}
                {messages.map((message, index) =>
                  message.role === 'user' ? (
                    <View
                      key={index}
                      className="max-w-[85%] self-end rounded-3xl rounded-br-md px-4 py-3"
                      style={{ backgroundColor: 'rgba(245,195,59,0.16)', borderWidth: 1, borderColor: 'rgba(245,195,59,0.28)' }}>
                      <AppText>{message.content}</AppText>
                    </View>
                  ) : (
                    <View key={index} className="gap-2">
                      <View className="max-w-[94%] flex-row items-end gap-2 self-start">
                        <HeidiAvatar size={28} />
                        <Glass radius={24} className="flex-1 gap-1 rounded-bl-md px-4 py-3">
                          <AppText variant="caption" tone="primary" className="font-sans-semibold">
                            Heidi
                          </AppText>
                          <AiText text={message.content} />
                        </Glass>
                      </View>
                      {message.actions?.map((action, actionIndex) => (
                        <View key={action.raw.id} className="ml-9">
                          <ActionCard
                            action={action.resolved}
                            status={action.status}
                            error={action.error}
                            onConfirm={() => confirmAction(index, actionIndex)}
                            onCancel={() => updateAction(index, actionIndex, { status: 'cancelled', error: null })}
                          />
                        </View>
                      ))}
                    </View>
                  ),
                )}
                {ask.isPending && (
                  <View className="flex-row items-center gap-2 self-start" accessibilityLiveRegion="polite">
                    <HeidiAvatar size={28} thinking />
                    <AppText tone="muted">A Heidi está pensando…</AppText>
                    <ActivityIndicator color={colors.primaryStrong} size="small" />
                  </View>
                )}
                {chatError && (
                  <AppText tone="expense" accessibilityLiveRegion="polite">
                    {chatError}
                  </AppText>
                )}
              </View>

              <AppText variant="caption" tone="muted">
                A Heidi é uma inteligência artificial e responde com base no resumo dos seus números. Podem conter erros: confira os valores antes de
                decidir. É educação financeira, não recomendação de investimento.
              </AppText>
            </>
          )}
        </View>
      </ScrollView>

      {hasConsent && !loading && (
        <View className="w-full max-w-[520px] gap-1.5 self-center px-4 pt-2" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
          <Glass radius={26} style={{ boxShadow: `${glass.innerShadow}, ${glass.dropShadow}` }}>
            <View className="flex-row items-end gap-2 py-1.5 pl-4 pr-1.5">
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder={left === 0 ? 'Limite de hoje atingido' : 'Pergunte à Heidi sobre o seu dinheiro…'}
                placeholderTextColor={palette.placeholder}
                selectionColor={colors.primary}
                multiline
                maxLength={1500}
                editable={left !== 0}
                accessibilityLabel="Sua pergunta"
                className="max-h-[120px] min-h-[44px] flex-1 py-2.5 font-sans text-[16px] text-ink"
                style={{ outlineStyle: 'none' } as object}
              />
              <Pressable
                onPress={() => send(draft)}
                disabled={!draft.trim() || busy || left === 0}
                accessibilityRole="button"
                accessibilityLabel="Enviar pergunta para a Heidi"
                className="h-11 w-11 items-center justify-center rounded-full bg-primary active:scale-95"
                style={{ opacity: !draft.trim() || busy || left === 0 ? 0.4 : 1 }}>
                <ArrowUp size={20} color={colors.onPrimary} strokeWidth={2.5} />
              </Pressable>
            </View>
          </Glass>
          {left !== null && (
            <AppText variant="caption" tone="muted" className="text-center">
              {left === 0 ? 'O limite volta amanhã.' : `Restam ${left} ${left === 1 ? 'pergunta' : 'perguntas'} hoje`}
            </AppText>
          )}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
