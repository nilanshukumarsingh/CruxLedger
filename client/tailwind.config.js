/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Warm Swiss Architectural Ledger system
        graphite: '#F4F1EA',   // Primary archival paper canvas
        charcoal: '#FCFBF8',   // Crisp white ledger sheet
        surface: '#ECE8DE',    // Recessed stone field / row tint
        border: '#D3CDC0',     // 1px ruled ledger hairline
        bone: '#151513',       // Deep carbon ink (primary text)
        steel: '#5A564C',      // Muted ink (secondary text, AA+ contrast)
        lime: {
          DEFAULT: '#1B4332',  // Engineering forest green (safe / rollback / primary action)
          dim: '#122E22',      // Darker hover green
        },
        amber: {
          DEFAULT: '#9E4B0A',  // Burnt ochre (compensatable / warning)
        },
        vermilion: {
          DEFAULT: '#BC2F21',  // Swiss signal red (critical crux / irreversible)
        },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        panel: '0 1px 2px rgba(21,21,19,0.06), 0 8px 24px -12px rgba(21,21,19,0.10)',
      },
    },
  },
  plugins: [],
};
