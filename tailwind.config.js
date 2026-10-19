/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    screens: { sm: '640px', md: '768px', lg: '1024px', xl: '1280px', '2xl': '1536px', '3xl': '1900px' },
    extend: {
      colors: {
        paper: '#F3EEE4',
        card: '#FCFAF5',
        sand: '#E8E0D0',
        line: '#D9D0BE',
        ink: '#1D2924',
        muted: '#5B6358',
        moss: { DEFAULT: '#2E5B4B', dark: '#20423A', soft: '#DCE8DD' },
        clay: { DEFAULT: '#B04F27', soft: '#F2DDD0' },
        ochre: { DEFAULT: '#C98F18', soft: '#F5E6BC' },
        sage: '#9DB794',
        slate2: '#34464A',
      },
      fontFamily: {
        display: ['"Fraunces Variable"', 'Georgia', 'serif'],
        sans: ['"DM Sans Variable"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 0 rgba(29,41,36,.04), 0 6px 18px -10px rgba(29,41,36,.25)',
      },
    },
  },
  plugins: [],
};
