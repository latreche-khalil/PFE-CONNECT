/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          900: '#0F2537',
          800: '#16354D',
          700: '#214969',
          600: '#335E80',
        },
        teal: {
          700: '#0A5C60',
          600: '#0D7377',
          500: '#128C91',
          100: '#E6F4F4',
          50: '#F2FAFA',
        },
        surface: {
          page: '#F8F7F4',
          muted: '#F3F2EE',
          card: '#FFFFFF',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
