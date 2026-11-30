import { useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useSession } from '@/features/auth/session-provider';
import type { Transaction } from '@/lib/database.types';
import { todayISO } from '@/lib/dates';
import { celebrate } from './celebrate';
import { closedInTheGreen } from './month-green';

type Movement = Pick<Transaction, 'type' | 'amount_cents' | 'charged_on' | 'category_id'>;

/**
 * Na tela inicial: se o mês passado fechou no azul, a Heidi comemora atravessando a tela.
 * Uma vez só por mês, por pessoa, neste aparelho.
 */
export function useMonthGreenCelebration(items: Movement[] | undefined) {
  const { session } = useSession();
  const userId = session?.user.id;
  const green = items ? closedInTheGreen(items, todayISO()) : null;
  const key = userId && green ? `heidrun:mes-azul:${userId}:${green.monthISO.slice(0, 7)}` : null;
  const message = green?.message;

  useEffect(() => {
    if (!key || !message) return;
    let cancelled = false;
    // Espera a tela assentar antes de ela aparecer.
    const timer = setTimeout(async () => {
      try {
        if (cancelled || (await AsyncStorage.getItem(key))) return;
        await AsyncStorage.setItem(key, new Date().toISOString());
        if (!cancelled) celebrate(message);
      } catch {
        // Sem armazenamento no aparelho: melhor não comemorar do que comemorar toda vez.
      }
    }, 900);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key, message]);
}
