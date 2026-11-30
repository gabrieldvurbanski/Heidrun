import { Platform } from 'react-native';

/**
 * Tela de abertura do app instalado no iPhone (PWA): fica no public/index.html e aparece antes
 * de qualquer código carregar. Quando o app está pronto, ela some num fade e sai da página.
 */
export function hideWebSplash() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const splash = document.getElementById('splash');
  if (!splash) return;
  splash.style.opacity = '0';
  setTimeout(() => splash.remove(), 450);
}
