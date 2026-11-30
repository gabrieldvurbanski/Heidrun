import { Platform, Share } from 'react-native';

/**
 * Entrega o CSV para a pessoa.
 * - Web/iPhone (PWA): abre o "Compartilhar" do aparelho com o arquivo (salvar em Arquivos, mandar
 *   por WhatsApp, e-mail...). Se o navegador não compartilha arquivos, baixa direto.
 * - App nativo: compartilha o conteúdo como texto (por enquanto, sem depender de módulo extra).
 * Devolve false se a pessoa cancelou.
 */
export async function shareCsv(fileName: string, csv: string): Promise<boolean> {
  if (Platform.OS !== 'web') {
    const result = await Share.share({ title: fileName, message: csv });
    return result.action !== Share.dismissedAction;
  }

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const file = new File([blob], fileName, { type: 'text/csv' });
  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: fileName });
      return true;
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return false; // fechou a janela de compartilhar
      // Outro erro (ex.: navegador recusou): cai para o download abaixo.
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
