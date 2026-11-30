import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';

/**
 * Mostra a resposta da IA (texto simples, sem markdown).
 * Linhas curtas terminando em ":" viram títulos; "• " e "1." viram itens de lista.
 */
export function AiText({ text, color }: { text: string; color?: string }) {
  const blocks = text.split(/\n+/).map((line) => line.trim()).filter(Boolean);

  return (
    <View className="gap-1.5">
      {blocks.map((line, index) => {
        const isHeading = line.endsWith(':') && line.length <= 40;
        const bullet = line.match(/^(•|-|\d+\.)\s+(.*)$/);
        if (isHeading) {
          return (
            <AppText key={index} variant="bodyStrong" className={index > 0 ? 'mt-2' : undefined}>
              {line}
            </AppText>
          );
        }
        if (bullet) {
          return (
            <View key={index} className="flex-row gap-2 pl-1">
              <AppText style={color ? { color } : undefined} className="min-w-[14px]">
                {bullet[1] === '-' ? '•' : bullet[1]}
              </AppText>
              <AppText style={color ? { color } : undefined} className="flex-1">
                {bullet[2]}
              </AppText>
            </View>
          );
        }
        return (
          <AppText key={index} style={color ? { color } : undefined}>
            {line}
          </AppText>
        );
      })}
    </View>
  );
}
