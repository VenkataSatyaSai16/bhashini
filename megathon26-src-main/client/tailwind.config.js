/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0fdf4',
          100: '#dcfce7',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
          900: '#14532d',
        },
        accessibility: {
          yellow: '#facc15',
          blue: '#3b82f6',
          contrastBg: '#090d16',
          cardBg: '#131b2e'
        }
      },
      fontSize: {
        'accessible-lg': '1.25rem',
        'accessible-xl': '1.5rem',
        'accessible-2xl': '2rem',
      }
    },
  },
  plugins: [],
}

