/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        crimson: {
          DEFAULT: '#D62839',
          dark: '#8D1726',
          light: '#FFF1F2',
          soft: '#FFE4E6',
        },
        slate: {
          bg: '#F8FAFC',
        },
        ink: {
          DEFAULT: '#172033',
          muted: '#475569',
        },
        emerald: {
          clinical: '#16A36A',
        },
        amber: {
          clinical: '#F4A62A',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(23, 32, 51, 0.06), 0 1px 2px -1px rgba(23, 32, 51, 0.04)',
        elevated: '0 10px 25px -5px rgba(23, 32, 51, 0.08), 0 8px 10px -6px rgba(23, 32, 51, 0.04)',
      },
    },
  },
  plugins: [],
};
