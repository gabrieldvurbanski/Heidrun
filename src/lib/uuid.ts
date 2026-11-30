/**
 * Gera um identificador único (UUID v4) para agrupar as parcelas de uma compra.
 * Não é usado para segurança, só para saber quais parcelas são da mesma compra.
 */
export function uuidV4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0;
    return (char === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
}
