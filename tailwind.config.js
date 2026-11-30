/** @type {import('tailwindcss').Config} */

// Cada cor aponta para uma variável CSS (ex.: --color-bg).
// Os valores reais (claro/escuro) moram em src/theme/palette.ts.
const token = (name) => `rgb(var(--color-${name}) / <alpha-value>)`;

module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        bg: token('bg'),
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
        sans: ['PlusJakartaSans_400Regular'],
        'sans-medium': ['PlusJakartaSans_500Medium'],
        'sans-semibold': ['PlusJakartaSans_600SemiBold'],
        'sans-bold': ['PlusJakartaSans_700Bold'],
        'sans-extrabold': ['PlusJakartaSans_800ExtraBold'],
      },
      borderRadius: {
        card: '24px',
      },
    },
  },
  plugins: [],
};
