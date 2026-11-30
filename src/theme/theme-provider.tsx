import { createContext, useContext, type ReactNode } from 'react';
import { View } from 'react-native';
import { useColorScheme, vars } from 'nativewind';

import { chartColors, cssVariablesFor, palette, type ColorMode, type Palette } from './palette';

type Theme = {
  mode: ColorMode;
  /** Cores em hex, para o que não aceita `className` (ícones, SVG, gradientes). */
  colors: Palette;
  chart: readonly string[];
};

// As variáveis são calculadas uma vez só, fora do componente.
const themeVariables = {
  light: vars(cssVariablesFor('light')),
  dark: vars(cssVariablesFor('dark')),
};

const ThemeContext = createContext<Theme | null>(null);

/**
 * Envolve o app e aplica as cores do modo atual (segue o claro/escuro do sistema).
 * Tudo que estiver dentro dele pode usar classes como `bg-surface` e `text-ink`.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { colorScheme } = useColorScheme();
  const mode: ColorMode = colorScheme === 'dark' ? 'dark' : 'light';

  const theme: Theme = { mode, colors: palette[mode], chart: chartColors[mode] };

  return (
    <ThemeContext.Provider value={theme}>
      <View style={themeVariables[mode]} className="flex-1 bg-bg">
        {children}
      </View>
    </ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) {
    throw new Error('useTheme precisa estar dentro do <ThemeProvider>.');
  }
  return theme;
}
