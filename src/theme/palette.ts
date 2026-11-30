/**
 * PALETA "ÂMBAR LÍQUIDO" — fonte única de verdade para as cores.
 *
 * Visual escuro e quente com vidro translúcido (estilo "liquid glass").
 * O amarelo é a luz do app: brilhos, botão principal e destaques.
 *
 * Contrastes verificados sobre o vidro (~#1A1814), mínimo para texto 4,5:1:
 *   ink ......... 15,9   inkMuted .... 6,9   primary ..... 10,3
 *   income ...... 7,7    expense ..... 6,3   onPrimary / primary ... 10,6
 */

export const palette = {
  bg: '#0B0A08', // preto quente (fundo de todas as telas)
  bgRaised: '#15130F', // parte inferior do degradê do fundo
  surface: '#1A1814', // cor "média" do vidro (para cálculos de contraste e fallback)
  surfaceMuted: '#24211B', // trilhos de progresso, campos
  border: '#2E2A23',
  ink: '#F7F3EA', // texto principal (branco quente)
  inkMuted: '#A39D90', // texto secundário
  primary: '#F5C33B', // amarelo mel
  primarySoft: '#3A3220', // fundo âmbar discreto
  primaryStrong: '#F5C33B', // texto em amarelo (legível no escuro)
  onPrimary: '#1C1A15', // texto sobre o amarelo
  income: '#5FC28A', // entradas
  expense: '#F07D6E', // saídas
} as const;

export type Palette = { [K in keyof typeof palette]: string };

/**
 * Receitas do "vidro". Ficam aqui para todo o app usar o mesmo material.
 * `boxShadow` com `inset` desenha a sombra interna (funciona em iOS, Android e web).
 */
export const glass = {
  fill: 'rgba(255, 255, 255, 0.055)',
  fillStrong: 'rgba(255, 255, 255, 0.09)',
  border: 'rgba(255, 255, 255, 0.10)',
  /** Reflexo na borda de cima + sombra interna embaixo = sensação de volume. */
  innerShadow:
    'inset 0 1px 0 rgba(255, 255, 255, 0.22), inset 0 -1px 0 rgba(0, 0, 0, 0.35), inset 0 0 28px rgba(255, 255, 255, 0.035)',
  /** Mesma ideia, com um brilho âmbar por dentro (cards de destaque). */
  innerShadowAmber:
    'inset 0 1px 0 rgba(255, 236, 179, 0.35), inset 0 -1px 0 rgba(0, 0, 0, 0.35), inset 0 0 36px rgba(245, 195, 59, 0.16)',
  dropShadow: '0 18px 40px rgba(0, 0, 0, 0.45)',
  /** Botão amarelo "líquido": brilho externo + reflexo + fundo mais escuro. */
  liquidPrimary:
    '0 8px 28px rgba(245, 195, 59, 0.45), inset 0 2px 1px rgba(255, 255, 255, 0.65), inset 0 -6px 12px rgba(150, 95, 0, 0.45)',
} as const;

/**
 * Cores das categorias nos gráficos, em ORDEM FIXA (a 1ª categoria sempre usa a 1ª cor).
 * Validadas para daltonismo e contraste sobre o fundo escuro.
 */
export const chartColors: readonly string[] = ['#D28E05', '#338CED', '#00A888', '#E76624', '#9887EF'];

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

/** Gera as variáveis CSS: { '--color-bg': '11 10 8', ... } */
export function cssVariables(): Record<string, string> {
  return Object.fromEntries(
    Object.entries(palette).map(([name, hex]) => [`--color-${toKebabCase(name)}`, hexToRgbChannels(hex)]),
  );
}
