/**
 * Avisos rápidos no topo da tela ("Gasto registrado", com "Desfazer" quando dá).
 * Qualquer tela chama `showToast(...)`; quem desenha é o ToastHost, no layout raiz.
 */
export type Toast = {
  message: string;
  /** Botão opcional no aviso (ex.: "Desfazer"). */
  action?: { label: string; onPress: () => void | Promise<void> };
};

type Listener = (toast: Toast) => void;
const listeners = new Set<Listener>();

export function showToast(toast: Toast) {
  listeners.forEach((listener) => listener(toast));
}

export function onToast(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
