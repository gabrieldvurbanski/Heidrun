import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

import type { Database } from './database.types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

if (!url || !key) {
  throw new Error(
    'Faltam as chaves do Supabase (EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_KEY). ' +
      'No computador: crie o ".env" a partir do ".env.example". No APK: cadastre as duas com "eas env:set" e gere o APK de novo.',
  );
}

/**
 * Cliente do Supabase: é por ele que o app fala com o banco e com o login.
 * A sessão fica salva no aparelho (AsyncStorage), então a pessoa continua logada.
 */
export const supabase = createClient<Database>(url, key, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// No celular, só renova o login enquanto o app está aberto na tela (economiza bateria).
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
