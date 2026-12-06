/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          900: '#24344D',
          800: '#33537D',
          700: '#3D4D6B',
          600: '#4B6387',
        },
        teal: {
          700: '#1D74A8',
          600: '#2896D3',
          500: '#34A4DF',
          100: '#EBF6FC',
          50: '#F4FAFE',
        },
        surface: {
          page: '#F7F9FC',
          muted: '#EFF3F8',
          card: '#FFFFFF',
        },
      },
      fontFamily: {
        sans: ["'Open Sans'", "'Amiri'", "'Segoe UI'", 'system-ui', '-apple-system', 'sans-serif'],
        heading: ["'Jost'", "'Amiri'", "'Open Sans'", 'sans-serif'],
        arabic: ["'Amiri'", 'serif'],
      },
    },
  },
  plugins: [],
}
