import { Platform } from 'react-native';

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB: um extrato de anos cabe folgado

export type PickedFile = { name: string; bytes: ArrayBuffer };

/**
 * Abre o seletor de arquivos do aparelho (no iPhone, o app Arquivos) para escolher o extrato.
 * Por enquanto só na versão web/PWA; no app Android chega junto com o APK.
 * Se a pessoa cancelar, a promessa simplesmente não termina (nada acontece na tela).
 */
export function pickStatementFile(): Promise<PickedFile> {
  return new Promise((resolve, reject) => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      reject(new Error('Escolher arquivo ainda não funciona neste aparelho. Use o Heidrun pelo navegador.'));
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.ofx,.qfx,.csv,.txt,text/csv,text/plain,application/x-ofx';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      if (file.size > MAX_BYTES) {
        reject(new Error('Arquivo grande demais (máximo 5 MB). Exporte um período menor.'));
        return;
      }
      resolve({ name: file.name, bytes: await file.arrayBuffer() });
    };
    input.click();
  });
}
