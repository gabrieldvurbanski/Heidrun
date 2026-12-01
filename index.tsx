/**
 * Porta de entrada do app (no lugar de "expo-router/entry"): é igual à padrão do Expo Router,
 * com uma rede de proteção em volta. Se algo der errado ao abrir, aparece uma tela com o erro
 * em vez de o app fechar sozinho.
 */
// `@expo/metro-runtime` precisa ser o primeiro import (recarregamento rápido na web).
import '@expo/metro-runtime';
import './src/lib/crash-guard-install';

import { App } from 'expo-router/build/qualified-entry';
import { renderRootComponent } from 'expo-router/build/renderRootComponent';

import { CrashGuardRoot } from './src/lib/crash-guard';

function GuardedApp() {
  return (
    <CrashGuardRoot>
      <App />
    </CrashGuardRoot>
  );
}

renderRootComponent(GuardedApp);
