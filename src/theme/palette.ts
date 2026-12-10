/**
 * PALETA "MEL CLARO" — fonte única de verdade para as cores.
 *
 * Fundo branco quente com o amarelo mel do Heidrun. O amarelo é PREENCHIMENTO
 * (botão principal, barras, reservatório); texto e ícones "amarelos" usam o
 * âmbar escuro (primaryStrong), porque amarelo sobre branco não dá para ler.
 *
 * Contrastes medidos (mínimo para texto 4,5:1), sobre branco / fundo / vidro âmbar:
 *   ink ........... 17,4 / 16,4 / 15,5     inkMuted ...... 6,7 / 6,3 / 5,9
 *   primaryStrong .. 5,5 / 5,2 / 4,9       expense ....... 5,7 / 5,4 / 5,1
 *   onAmberMuted ... 7,2 / 6,7 / 6,4       onPrimary sobre o amarelo ... 10,6
 */

export const palette = {
  bg: '#FBF8F1', // branco quente (fundo de todas as telas)
  bgRaised: '#F5EEDD', // parte de baixo do degradê do fundo
  surface: '#FFFFFF', // cartões, avisos, campos
  surfaceMuted: '#EEE7D6', // trilhos de progresso, barras vazias
  border: '#E6DDC8',
  ink: '#1C1A15', // texto principal (quase preto, quente)
  inkMuted: '#625C4E', // texto secundário
  primary: '#F5C33B', // amarelo mel (preenchimento)
  primarySoft: '#FDF3D6', // fundo âmbar bem claro
  primaryStrong: '#8A6100', // âmbar escuro: texto, links e ícones de destaque
  onPrimary: '#1C1A15', // texto sobre o amarelo
  onAmberMuted: '#6A5524', // texto secundário sobre os cartões âmbar
  placeholder: '#8C8573', // texto de exemplo dentro dos campos
  income: '#15703A', // entradas
  expense: '#B83A2A', // saídas
} as const;

export type Palette = { [K in keyof typeof palette]: string };

/** Tons translúcidos para linhas e fundos discretos (sobre o fundo claro). */
export const tint = {
  /** Linha fina entre itens de uma lista. */
  hairline: 'rgba(28, 26, 21, 0.08)',
  /** Fundo discreto: bolinha de ícone, item selecionado, "osso" do carregamento. */
  subtle: 'rgba(28, 26, 21, 0.05)',
  /** Fundo âmbar claro e sua borda (destaques). */
  amber: 'rgba(245, 195, 59, 0.16)',
  amberBorder: 'rgba(200, 145, 20, 0.40)',
} as const;

/**
 * Receitas do "vidro" claro. Ficam aqui para todo o app usar o mesmo material.
 * `boxShadow` com `inset` desenha a sombra interna (funciona em iOS, Android e web).
 */
export const glass = {
  fill: 'rgba(255, 255, 255, 0.78)',
  fillStrong: 'rgba(255, 255, 255, 0.92)',
  border: 'rgba(28, 26, 21, 0.08)',
  /** Reflexo na borda de cima + leve sombra embaixo = sensação de volume. */
  innerShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.95), inset 0 -1px 0 rgba(28, 26, 21, 0.04)',
  /** Mesma ideia, com um brilho âmbar por dentro (cards de destaque). */
  innerShadowAmber: 'inset 0 1px 0 rgba(255, 255, 255, 0.9), inset 0 0 36px rgba(245, 195, 59, 0.22)',
  dropShadow: '0 10px 30px rgba(110, 80, 20, 0.12)',
  /** Botão amarelo "líquido": brilho externo + reflexo + fundo mais escuro. */
  liquidPrimary:
    '0 6px 18px rgba(214, 150, 20, 0.35), inset 0 2px 1px rgba(255, 255, 255, 0.7), inset 0 -6px 12px rgba(150, 95, 0, 0.28)',
} as const;

/**
 * Cores das categorias nos gráficos, em ORDEM FIXA (a 1ª categoria sempre usa a 1ª cor).
 * Validadas para daltonismo sobre o fundo claro. Duas ficam abaixo de 3:1 de contraste com o branco,
 * por isso todo gráfico com elas mostra nome e valor por escrito (a cor nunca é a única pista).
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
