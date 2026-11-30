/** @type {import('tailwindcss').Config} */

// Cada cor aponta para uma variável CSS (ex.: --color-bg).
// Os valores reais (claro/escuro) moram em src/theme/palette.ts.
const token = (name) => `rgb(var(--color-${name}) / <alpha-value>)`;

module.exports = {
  // Os testes ficam de fora: eles têm textos de exemplo (ex.: datas de OFX como "[-3:BRT]")
  // que o Tailwind confundiria com classes e viraria CSS inválido (quebra o app Android).
  content: ['./src/**/*.{ts,tsx}', '!./src/**/*.test.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        bg: token('bg'),
        'bg-raised': token('bg-raised'),
        surface: token('surface'),
        'surface-muted': token('surface-muted'),
        border: token('border'),
        ink: token('ink'),
        'ink-muted': token('ink-muted'),
        primary: token('primary'),
        'primary-soft': token('primary-soft'),
        'primary-strong': token('primary-strong'),
        'on-primary': token('on-primary'),
        income: token('income'),
        expense: token('expense'),
      },
      // Cada peso é uma família própria (é assim que fontes funcionam no celular).
      // Use `font-sans-bold` em vez de `font-bold`, para não misturar peso + família.
      fontFamily: {
        sans: ['Geist_400Regular'],
        'sans-medium': ['Geist_500Medium'],
        'sans-semibold': ['Geist_600SemiBold'],
        'sans-bold': ['Geist_700Bold'],
        'sans-extrabold': ['Geist_800ExtraBold'],
        // Geist: fonte da interface. Sora: números de destaque (saldo, valores grandes)
        display: ['Sora_600SemiBold'],
        'display-bold': ['Sora_700Bold'],
      },
      borderRadius: {
        card: '24px',
      },
    },
  },
  plugins: [],
};
