import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { PrimaryButton } from '@/components/ui/primary-button';
import { TextField } from '@/components/ui/text-field';
import { friendlyError } from '@/features/finance/api';
import { supabase } from '@/lib/supabase';

const schema = z.object({
  email: z.string().trim().email('Digite um e-mail válido, como nome@exemplo.com.'),
  password: z.string().min(6, 'A senha precisa ter pelo menos 6 caracteres.'),
});
type FormValues = z.infer<typeof schema>;

type Mode = 'signIn' | 'signUp';

/** Tela de entrada: login e criação de conta no mesmo lugar. */
export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>('signIn');
  const [serverError, setServerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { control, handleSubmit, formState } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setServerError(null);
    setNotice(null);
    try {
      if (mode === 'signIn') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        return; // a navegação acontece sozinha quando a sessão muda
      }
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;
      if (!data.session) {
        setNotice(`Enviamos um link de confirmação para ${email}. Abra o e-mail, confirme e volte para entrar.`);
        setMode('signIn');
      }
    } catch (error) {
      setServerError(friendlyError(error));
    }
  });

  const isSignUp = mode === 'signUp';

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24 }}>
        <View className="w-full max-w-[440px] flex-1 justify-center gap-8 self-center px-5">
          <View className="gap-2">
            {/* A mascote: Heidrun, a cabra do hidromel que nunca acaba */}
            <Image
              source={require('@/assets/brand/heidrun-mascote-360.png')}
              accessibilityIgnoresInvertColors
              accessible={false}
              style={{ width: 96, height: 96, borderRadius: 26, marginBottom: 12, boxShadow: '0 12px 32px rgba(245, 166, 35, 0.25)' }}
            />
            <AppText variant="display">Heidrun</AppText>
            <AppText tone="muted">Saiba quanto ainda pode gastar no mês, sem planilha.</AppText>
          </View>

          <Glass className="gap-5 p-5">
            <AppText variant="heading">{isSignUp ? 'Criar sua conta' : 'Entrar'}</AppText>

            <Controller
              control={control}
              name="email"
              render={({ field }) => (
                <TextField
                  label="E-mail"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  placeholder="nome@exemplo.com"
                  error={formState.errors.email?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="password"
              render={({ field }) => (
                <TextField
                  label="Senha"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  secureTextEntry
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  textContentType={isSignUp ? 'newPassword' : 'password'}
                  placeholder={isSignUp ? 'Mínimo de 6 caracteres' : 'Sua senha'}
                  onSubmitEditing={() => onSubmit()}
                  error={formState.errors.password?.message}
                />
              )}
            />

            {serverError && (
              <AppText tone="expense" accessibilityLiveRegion="polite">
                {serverError}
              </AppText>
            )}
            {notice && (
              <AppText tone="primary" accessibilityLiveRegion="polite">
                {notice}
              </AppText>
            )}

            <PrimaryButton label={isSignUp ? 'Criar conta' : 'Entrar'} onPress={() => onSubmit()} loading={formState.isSubmitting} />
          </Glass>

          <Pressable
            onPress={() => {
              setMode(isSignUp ? 'signIn' : 'signUp');
              setServerError(null);
            }}
            accessibilityRole="button"
            className="min-h-[44px] items-center justify-center">
            <AppText tone="muted">
              {isSignUp ? 'Já tem conta? ' : 'Primeira vez aqui? '}
              <AppText tone="primary" className="font-sans-semibold">
                {isSignUp ? 'Entrar' : 'Criar conta'}
              </AppText>
            </AppText>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
