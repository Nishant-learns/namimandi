/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ledger: {
          bg: '#F7F5EE',
          surface: '#FFFFFF',
          surfaceAlt: '#EFECE2',
          border: '#DDD7C7',
          forest: '#143325',
          forestSoft: '#1E4A36',
          gold: '#C98A12',
          goldBright: '#F2B830',
          goldBg: '#FDF6E2',
          terracotta: '#B54321',
          terracottaBg: '#FCEEE9',
          ink: '#1A1F1C',
          muted: '#525C56',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
