import "@/global.css";

import { useEffect } from "react";
import {
  DefaultTheme,
  Stack,
  ThemeProvider as NavigationThemeProvider,
} from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
  Geist_800ExtraBold,
} from "@expo-google-fonts/geist";
import { Sora_600SemiBold, Sora_700Bold } from "@expo-google-fonts/sora";

import { SessionProvider, useSession } from "@/features/auth/session-provider";
import { useSettings } from "@/features/finance/api";
import { ToastHost } from "@/features/feedback/toast-host";
import { HeidiCelebrationHost } from "@/features/heidi/heidi-celebration";
import { queryClient } from "@/lib/query-client";
import { hideWebSplash } from "@/lib/web-splash";
import { palette } from "@/theme/palette";
import { ThemeProvider } from "@/theme/theme-provider";

// Tema do navegador de telas: claro e com fundo transparente,
// para o fundo com brilho âmbar (ThemeProvider) aparecer atrás de todas as telas.
const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: "transparent",
    card: "transparent",
    primary: palette.primaryStrong,
  },
};

// Mantém a tela de abertura até as fontes e a sessão carregarem.
SplashScreen.preventAutoHideAsync();

/**
 * Rotas protegidas: sem login, só a tela "entrar" existe;
 * com login, só as telas do app. O Expo Router redireciona sozinho.
 */
function RootNavigator() {
  const { session, isLoading: isSessionLoading } = useSession();
  const isSignedIn = Boolean(session);

  // Perfil: quem ainda não respondeu "Vamos nos conhecer" vai direto para lá.
  const settings = useSettings({ enabled: isSignedIn });
  const needsProfile =
    isSignedIn && settings.isSuccess && !settings.data?.onboarded_at;
  const isLoading = isSessionLoading || (isSignedIn && settings.isPending);

  // Ao sair da conta, apaga os dados em cache (privacidade em aparelho compartilhado).
  useEffect(() => {
    if (!isSessionLoading && !isSignedIn) queryClient.clear();
  }, [isSessionLoading, isSignedIn]);

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync();
      hideWebSplash();
    }
  }, [isLoading]);

  if (isLoading) return null;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "transparent" },
      }}
    >
      <Stack.Protected guard={isSignedIn && !needsProfile}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="novo-lancamento"
          options={{
            presentation: "modal",
            contentStyle: { backgroundColor: palette.bg },
          }}
        />
        <Stack.Screen
          name="gastei"
          options={{
            presentation: "modal",
            contentStyle: { backgroundColor: palette.bg },
          }}
        />
        <Stack.Screen name="transacoes" />
        <Stack.Screen name="ajustes" />
        <Stack.Screen name="investimentos" />
        <Stack.Screen name="dicas" />
        <Stack.Screen name="importar" />
        <Stack.Screen name="relatorios" />
        <Stack.Screen name="orcamento" />
        <Stack.Screen name="investimento" />
        <Stack.Screen name="investimento-editar" />
        <Stack.Screen name="movimentacao" />
        <Stack.Screen name="heidi" />
        <Stack.Screen name="contas-fixas" />
        <Stack.Screen name="cartoes" />
        <Stack.Screen name="cartao" />
        <Stack.Screen name="recebimentos" />
        <Stack.Screen name="recebimento" />
      </Stack.Protected>
      <Stack.Protected guard={isSignedIn}>
        <Stack.Screen name="perfil" />
      </Stack.Protected>
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="entrar" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
    Geist_800ExtraBold,
    Sora_600SemiBold,
    Sora_700Bold,
  });

  if (!fontsLoaded) return null;

  return (
    // Na web, o Expo Router fixa a área segura em zero (para renderização no servidor, que não usamos).
    // Este provedor mede de verdade a área do relógio/notch do iPhone, para o conteúdo não ficar embaixo dela.
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <ThemeProvider>
            <NavigationThemeProvider value={navigationTheme}>
              <StatusBar style="dark" />
              <RootNavigator />
              {/* A Heidi atravessa a tela nas comemorações (meta batida, mês no azul). */}
              <HeidiCelebrationHost />
              {/* Avisos rápidos no topo ("Gasto registrado", com Desfazer). */}
              <ToastHost />
            </NavigationThemeProvider>
          </ThemeProvider>
        </SessionProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
