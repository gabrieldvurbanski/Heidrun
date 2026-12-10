import { View } from 'react-native';
import { router } from 'expo-router';

import { Screen, ScreenHeader } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { PrimaryButton } from '@/components/ui/primary-button';
import { useSession } from '@/features/auth/session-provider';
import { useSetAiConsent, hasCurrentConsent } from '@/features/ai/api';
import { friendlyError, useSettings } from '@/features/finance/api';
import { confirmAction } from '@/lib/confirm';
import { GOALS } from '@/features/profile/goals';
import { formatBRDate } from '@/lib/dates';
import { formatBRL } from '@/lib/money';
import { supabase } from '@/lib/supabase';
import { ToolsGrid } from '@/features/simple/tools-grid';

/** Configurações: perfil, "Mais ferramentas" (tudo o que é avançado), Heidi e conta. */
export default function SettingsScreen() {
  const { session } = useSession();
  const settings = useSettings();
  const aiConsent = useSetAiConsent();
  const consentAt = settings.data?.ai_consent_at;

  return (
    <Screen stacked>
      <ScreenHeader title="Configurações" />

      <View className="gap-3">
        <AppText variant="heading">Mais ferramentas</AppText>
        <ToolsGrid />
      </View>

      <View className="gap-3">
        <AppText variant="heading">Seu perfil</AppText>
        <Glass className="gap-3 p-4">
          <ProfileLine label="Nome" value={settings.data?.display_name} />
          <ProfileLine label="Aniversário" value={settings.data?.birth_date ? formatBRDate(settings.data.birth_date) : null} />
          <ProfileLine
            label="Renda mensal"
            value={settings.data?.monthly_income_cents ? formatBRL(settings.data.monthly_income_cents) : null}
          />
          <ProfileLine
            label="Objetivos"
            value={
              GOALS.filter((goal) => settings.data?.goals.includes(goal.id))
                .map((goal) => goal.label)
                .join(' · ') || null
            }
          />
        </Glass>
        <PrimaryButton
          label="Editar perfil"
          variant="ghost"
          onPress={() => router.push({ pathname: '/perfil', params: { editar: '1' } })}
        />
      </View>

      <View className="gap-3">
        <AppText variant="heading">Heidi (assistente de IA)</AppText>
        <AppText tone="muted">
          {consentAt && hasCurrentConsent(consentAt)
            ? `Autorizado em ${formatBRDate(consentAt.slice(0, 10))}. A cada pergunta, o app envia à Heidi um resumo dos seus números (sem nome, e-mail ou descrição dos gastos). Ela pode propor registros, e só você confirma.`
            : consentAt
              ? 'A Heidi ganhou novidades (agora ela propõe registros). Ao abrir, o app mostra o que mudou e pede sua autorização de novo.'
              : 'Desligado. Ao abrir, o app explica o que é enviado e pede sua autorização.'}
        </AppText>
        <PrimaryButton label="Conversar com a Heidi" variant="ghost" onPress={() => router.push('/heidi')} />
        {consentAt && session && (
          <PrimaryButton
            label="Revogar autorização"
            variant="danger"
            loading={aiConsent.isPending}
            onPress={() =>
              confirmAction(
                'Revogar autorização?',
                'A Heidi para de receber o resumo dos seus números. As dicas comuns continuam funcionando.',
                'Revogar',
                () => aiConsent.mutate({ userId: session.user.id, allowed: false }),
              )
            }
          />
        )}
        {aiConsent.error && <AppText tone="expense">{friendlyError(aiConsent.error)}</AppText>}
      </View>

      <View className="gap-3">
        <AppText variant="heading">Conta</AppText>
        <Glass className="gap-1 p-4">
          <AppText variant="caption" tone="muted">
            Conectado como
          </AppText>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {session?.user.email ?? '—'}
          </AppText>
        </Glass>
        <PrimaryButton label="Sair da conta" variant="danger" onPress={() => supabase.auth.signOut()} />
      </View>
    </Screen>
  );
}

function ProfileLine({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <View className="gap-0.5">
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
      <AppText variant="bodyStrong">{value || '—'}</AppText>
    </View>
  );
}
