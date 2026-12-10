/**
 * REDE DE PROTEÇÃO: se algo der errado ao abrir o app, ele MOSTRA o erro na tela em vez de fechar.
 * (Num APK, um erro na abertura simplesmente fecha o app, sem dizer nada.)
 *
 * A tela de erro usa só componentes básicos, sem o sistema de estilos e sem fontes do app,
 * para funcionar mesmo se o problema estiver justamente neles.
 */
import { Component, useSyncExternalStore, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';

type Crash = { message: string; stack: string };

let crash: Crash | null = null;
const listeners = new Set<() => void>();

function report(error: unknown) {
  const err = error instanceof Error ? error : new Error(String(error));
  crash = { message: err.message || String(err), stack: (err.stack ?? '').split('\n').slice(0, 8).join('\n') };
  listeners.forEach((listener) => listener());
}

function clear() {
  crash = null;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

type ErrorUtilsLike = {
  getGlobalHandler: () => (error: unknown, isFatal?: boolean) => void;
  setGlobalHandler: (handler: (error: unknown, isFatal?: boolean) => void) => void;
};

/** Erros "fatais" fora da tela (que fechariam o app) também viram a tela de erro. Só no celular. */
export function installCrashGuard() {
  const errorUtils = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
  if (Platform.OS === 'web' || !errorUtils) return;
  const previous = errorUtils.getGlobalHandler();
  errorUtils.setGlobalHandler((error, isFatal) => {
    if (isFatal) report(error);
    // Em desenvolvimento, mantém também o aviso vermelho padrão do React Native.
    if (__DEV__ || !isFatal) previous(error, isFatal);
  });
}

function CrashScreen({ error, onRetry }: { error: Crash; onRetry: () => void }) {
  // Diagnóstico sem expor valores: só diz se as chaves vieram no build.
  const hasUrl = Boolean(process.env.EXPO_PUBLIC_SUPABASE_URL);
  const hasKey = Boolean(process.env.EXPO_PUBLIC_SUPABASE_KEY);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#FBF8F1' }} contentContainerStyle={{ padding: 24, paddingTop: 72, gap: 16 }}>
      <Text style={{ color: '#8A6100', fontSize: 22, fontWeight: '700' }}>O Heidrun encontrou um erro ao abrir</Text>
      <Text style={{ color: '#1C1A15', fontSize: 16 }}>Tire um print desta tela e mande para quem instalou o app.</Text>
      <View style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14, gap: 8 }}>
        <Text style={{ color: '#B83A2A', fontSize: 15, fontWeight: '600' }}>{error.message}</Text>
        <Text style={{ color: '#625C4E', fontSize: 12 }}>
          Chaves do Supabase no app: endereço {hasUrl ? 'sim' : 'NÃO'} · chave {hasKey ? 'sim' : 'NÃO'} · {Platform.OS}{' '}
          {String(Platform.Version)}
        </Text>
        {error.stack ? <Text style={{ color: '#625C4E', fontSize: 11 }}>{error.stack}</Text> : null}
      </View>
      <Pressable
        onPress={onRetry}
        accessibilityRole="button"
        style={{ backgroundColor: '#F5C33B', borderRadius: 999, paddingVertical: 14, alignItems: 'center' }}>
        <Text style={{ color: '#1C1A15', fontSize: 16, fontWeight: '700' }}>Tentar de novo</Text>
      </Pressable>
    </ScrollView>
  );
}

/** Pega erros ao desenhar as telas (inclusive ao carregar o código de uma tela). */
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    report(error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Envolve o app inteiro: mostra a tela de erro no lugar dele quando algo quebra. */
export function CrashGuardRoot({ children }: { children: ReactNode }) {
  const current = useSyncExternalStore(subscribe, () => crash, () => crash);
  // `key` muda ao tentar de novo: o app inteiro recomeça do zero.
  const [attempt, setAttempt] = useAttempt();
  if (current) {
    return (
      <CrashScreen
        error={current}
        onRetry={() => {
          clear();
          setAttempt();
        }}
      />
    );
  }
  return <Boundary key={attempt}>{children}</Boundary>;
}

let attempts = 0;
const attemptListeners = new Set<() => void>();
function useAttempt(): [number, () => void] {
  const value = useSyncExternalStore(
    (listener) => {
      attemptListeners.add(listener);
      return () => {
        attemptListeners.delete(listener);
      };
    },
    () => attempts,
    () => attempts,
  );
  return [
    value,
    () => {
      attempts += 1;
      attemptListeners.forEach((listener) => listener());
    },
  ];
}
