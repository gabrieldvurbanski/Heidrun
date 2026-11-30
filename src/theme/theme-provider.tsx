import { createContext, useContext, type ReactNode } from 'react';
import { View } from 'react-native';
import { vars } from 'nativewind';

import { AmbientBackground } from '@/components/ambient-background';
import { chartColors, cssVariables, palette, type Palette } from './palette';

type Theme = {
  /** Cores em hex, para o que não aceita `className` (ícones, SVG, gradientes). */
  colors: Palette;
  chart: readonly string[];
};

const theme: Theme = { colors: palette, chart: chartColors };
const themeVariables = vars(cssVariables());

const ThemeContext = createContext<Theme>(theme);

/**
 * Envolve o app: aplica as cores (classes como `text-ink`, `bg-primary`)
 * e desenha o fundo com os brilhos âmbar, compartilhado por todas as telas.
 *
 * O app é escuro por design (o vidro e o brilho dependem disso).
 * Um tema claro pode voltar no futuro adicionando outra paleta aqui.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <ThemeContext.Provider value={theme}>
      <View style={themeVariables} className="flex-1 bg-bg">
        <AmbientBackground />
        {children}
      </View>
    </ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
