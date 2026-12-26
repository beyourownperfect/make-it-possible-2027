/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: 'var(--font-sans)',
      },
      // Themed by data-surface in src/styles/tokens.css
      colors: {
        paper: 'var(--paper)',
        well: { DEFAULT: 'var(--well)', tint: 'var(--well-tint)' },
        fg: { DEFAULT: 'var(--fg)', muted: 'var(--fg-muted)' },
        line: { DEFAULT: 'var(--line)', soft: 'var(--line-soft)' },
        solid: { DEFAULT: 'var(--solid)', hover: 'var(--solid-hover)', fg: 'var(--solid-fg)' },
        wash: 'var(--wash)',
        coral: { deep: 'var(--coral-deep)', deeper: '#b5341c' },
        cobalt: 'var(--cobalt-ink)',
        danger: 'var(--danger-text)',
      },
      boxShadow: {
        'hard-2': '2px 2px 0 var(--drop)',
        'hard-3': '3px 3px 0 var(--drop)',
        'hard-4': '4px 4px 0 var(--drop)',
        'hard-5': '5px 5px 0 var(--drop)',
        'hard-6': '6px 6px 0 var(--drop)',
        'hard-7': '7px 7px 0 var(--drop)',
      },
    },
  },
  plugins: [],
};
