/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      // Custom breakpoints para melhor suporte a diferentes níveis de zoom
      screens: {
        'xs': '475px',
        // sm: 640px (default)
        // md: 768px (default)
        // lg: 1024px (default)
        'xl': '1280px',
        '2xl': '1536px',
        // Custom breakpoints para zoom 125% e 150%
        'zoom-125': '1229px', // Equivalente a 1536px em zoom 125%
        'zoom-150': '1024px', // Equivalente a 1536px em zoom 150%
      },
      // Adicionar line-clamp utilities
      lineClamp: {
        7: '7',
        8: '8',
        9: '9',
        10: '10',
      },
    },
  },
  plugins: [],
};
