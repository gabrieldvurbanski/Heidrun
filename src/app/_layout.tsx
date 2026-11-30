import "@/global.css";

import { useEffect } from "react";
import {
  DarkTheme,
  Stack,
  ThemeProvider as NavigationThemeProvider,
} from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
  Geist_800ExtraBold,
} from "@expo-google-fonts/geist";
import { Sora_600SemiBold, Sora_700Bold } from "@expo-google-fonts/sora";

import { ThemeProvider } from "@/theme/theme-provider";

// Tema do navegador de telas: escuro e com fundo transparente,
// para o fundo com brilho âmbar (ThemeProvider) aparecer atrás de todas as telas.
const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: "transparent",
    card: "transparent",
    primary: "#F5C33B",
  },
};

// Mantém a tela de abertura até as fontes carregarem (evita "piscar" a fonte do sistema).
SplashScreen.preventAutoHideAsync();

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

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <ThemeProvider>
      <NavigationThemeProvider value={navigationTheme}>
        <StatusBar style="light" />
        {/* Telas transparentes: o fundo com brilho âmbar vem do ThemeProvider */}
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: "transparent" },
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="novo-lancamento"
            options={{
              presentation: "modal",
              contentStyle: { backgroundColor: "#0B0A08" },
            }}
          />
        </Stack>
      </NavigationThemeProvider>
    </ThemeProvider>
  );
}
