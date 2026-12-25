/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        graphite: '#0B0D0F',
        charcoal: '#13161B',
        surface: '#181C22',
        border: '#252A32',
        bone: '#F2F1EC',
        steel: '#8E97A4',
        lime: {
          DEFAULT: '#C6F135',
          dim: '#9FC426',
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
        panel: '0 0 0 1px rgba(255,255,255,0.04), 0 16px 40px -20px rgba(0,0,0,0.8)',
      },
    },
  },
  plugins: [],
};
