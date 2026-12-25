/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        graphite: '#090B0E',
        charcoal: '#111419',
        surface: '#171B22',
        border: '#232831',
        bone: '#F2F1EC',
        steel: '#8D96A5',
        lime: {
          DEFAULT: '#C6F135',
          dim: '#A8CE28',
        },
        amber: {
          DEFAULT: '#F59E0B',
        },
        vermilion: {
          DEFAULT: '#EF4444',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        panel: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 18px 48px -22px rgba(0,0,0,0.85)',
      },
    },
  },
  plugins: [],
};
