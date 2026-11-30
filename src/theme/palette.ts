/**
 * PALETA DO APP — fonte única de verdade para as cores.
 *
 * Regra principal: amarelo NÃO é cor de texto sobre fundo claro
 * (contraste 1,6:1, ilegível). Ele é usado como PREENCHIMENTO
 * (botões, cartão de saldo, destaques), sempre com `onPrimary` (texto escuro) por cima.
 *
 * Contrastes verificados (mínimo exigido para texto: 4,5:1):
 *   ink / bg ............ 16,4   inkMuted / surface ... 5,5
 *   onPrimary / primary . 10,6   primaryStrong / primarySoft ... 5,6
 *   income / bg ......... 4,8    expense / bg ......... 5,1
 */

export type ColorMode = 'light' | 'dark';

export const palette = {
  light: {
    bg: '#FBF8F1', // branco quente (fundo das telas)
    surface: '#FFFFFF', // cards
    surfaceMuted: '#F4EFE3', // chips, campos, trilhos de progresso
    border: '#ECE5D5',
    ink: '#1C1A15', // texto principal (preto quente)
    inkMuted: '#6E685C', // texto secundário
    primary: '#F5C33B', // amarelo mel
    primarySoft: '#FDF1CC', // amarelo bem claro (fundos de destaque)
    primaryStrong: '#7A5B00', // "amarelo" legível como texto em fundo claro
    onPrimary: '#1C1A15', // texto sobre o amarelo
    income: '#2E7D4F', // entradas
    expense: '#B8432F', // saídas
  },
  dark: {
    bg: '#14130F',
    surface: '#1E1C17',
    surfaceMuted: '#29261F',
    border: '#34302A',
    ink: '#F7F3EA',
    inkMuted: '#A39D90',
    primary: '#F5C33B',
    primarySoft: '#3A3220',
    primaryStrong: '#F5C33B',
    onPrimary: '#1C1A15',
    income: '#5FC28A',
    expense: '#F07D6E',
  },
} as const;

export type Palette = { [K in keyof (typeof palette)['light']]: string };

/**
 * Cores das categorias nos gráficos, em ORDEM FIXA (a 1ª categoria sempre usa a 1ª cor).
 * Validadas para daltonismo e para distinção entre vizinhas no gráfico de rosca.
 * O modo escuro usa os mesmos tons, ajustados para o fundo escuro.
 */
export const chartColors: Record<ColorMode, readonly string[]> = {
  light: ['#F2A600', '#257DE0', '#00B894', '#F47230', '#8A63D2'],
  dark: ['#D28E05', '#338CED', '#00A888', '#E76624', '#9887EF'],
};

/** '#F5C33B' -> '245 195 59' (formato que o Tailwind usa com opacidade). */
function hexToRgbChannels(hex: string): string {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}

/** 'surfaceMuted' -> 'surface-muted' (nome usado nas classes do Tailwind). */
function toKebabCase(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

/** Gera as variáveis CSS de um modo: { '--color-bg': '251 248 241', ... } */
export function cssVariablesFor(mode: ColorMode): Record<string, string> {
  return Object.fromEntries(
    Object.entries(palette[mode]).map(([name, hex]) => [
      `--color-${toKebabCase(name)}`,
      hexToRgbChannels(hex),
    ]),
  );
}
