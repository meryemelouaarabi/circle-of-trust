/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0B1020', bg2: '#151D32', primary: '#6655E8', glow: '#A78BFA',
        ok: '#22C55E', danger: '#EF4444', ink: '#F8FAFC', mute: '#94A3B8',
      },
      fontFamily: { sans: ['Cairo', 'Tajawal', 'system-ui', 'sans-serif'] },
      boxShadow: { glow: '0 0 24px rgba(167,139,250,.35)' },
    },
  },
  plugins: [],
};
