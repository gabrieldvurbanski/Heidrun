/**
 * Avisa que é hora da Heidi comemorar (ela atravessa a tela trotando, com um balãozinho).
 * Qualquer tela pode chamar `celebrate('Meta batida!')`; quem desenha é o HeidiCelebrationHost, no layout raiz.
 */
type Listener = (message: string) => void;

const listeners = new Set<Listener>();

export function celebrate(message: string) {
  listeners.forEach((listener) => listener(message));
}

export function onCelebrate(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
