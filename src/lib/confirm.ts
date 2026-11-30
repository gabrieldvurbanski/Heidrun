import { Alert, Platform } from 'react-native';

/**
 * Pergunta "tem certeza?" antes de uma ação que apaga ou esconde algo.
 * Na web usa a caixa do navegador; no celular, o alerta nativo.
 */
export function confirmAction(title: string, message: string, actionLabel: string, onConfirm: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancelar', style: 'cancel' },
    { text: actionLabel, style: 'destructive', onPress: onConfirm },
  ]);
}
