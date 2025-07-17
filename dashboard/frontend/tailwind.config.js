/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        gold: {
          50: '#FFFDF7',
          100: '#FFFAEB',
          200: '#FFF5D6',
          300: '#FFE8A3',
          400: '#FFD700',
          500: '#FFC107',
          600: '#FFB300',
          700: '#FF9F00',
          800: '#E68900',
          900: '#CC7A00',
        },
        black: {
          50: '#1A1A1A',
          100: '#141414',
          200: '#0F0F0F',
          300: '#0A0A0A',
          400: '#050505',
          500: '#000000',
          600: '#000000',
          700: '#000000',
          800: '#000000',
          900: '#000000',
        },
      },
      fontFamily: {
        'orbitron': ['Orbitron', 'monospace'],
        'rajdhani': ['Rajdhani', 'sans-serif'],
        'mono': ['Space Mono', 'monospace'],
      },
      animation: {
        'glow': 'glow 2s ease-in-out infinite alternate',
        'pulse-gold': 'pulse-gold 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float': 'float 6s ease-in-out infinite',
        'scan': 'scan 3s ease-in-out infinite',
        'flicker': 'flicker 2s linear infinite',
        'matrix': 'matrix 20s linear infinite',
      },
      keyframes: {
        glow: {
          'from': { 'text-shadow': '0 0 10px #FFD700, 0 0 20px #FFD700, 0 0 30px #FFD700' },
          'to': { 'text-shadow': '0 0 20px #FFD700, 0 0 30px #FFD700, 0 0 40px #FFD700' }
        },
        'pulse-gold': {
          '0%, 100%': { opacity: 1 },
          '50%': { opacity: .5 }
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-20px)' }
        },
        scan: {
          '0%, 100%': { transform: 'translateY(-100%)' },
          '50%': { transform: 'translateY(100%)' }
        },
        flicker: {
          '0%, 100%': { opacity: 1 },
          '50%': { opacity: 0.8 }
        },
        matrix: {
          '0%': { transform: 'translateY(0)' },
          '100%': { transform: 'translateY(100%)' }
        }
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gold-gradient': 'linear-gradient(135deg, #FFD700 0%, #FFC107 50%, #FFB300 100%)',
        'black-gradient': 'linear-gradient(135deg, #1A1A1A 0%, #0A0A0A 50%, #000000 100%)',
      },
      boxShadow: {
        'neon-gold': '0 0 5px theme("colors.gold.400"), 0 0 20px theme("colors.gold.400"), 0 0 40px theme("colors.gold.400")',
        'neon-white': '0 0 5px theme("colors.white"), 0 0 20px theme("colors.white"), 0 0 40px theme("colors.white")',
        'inner-gold': 'inset 0 0 20px theme("colors.gold.400")',
      },
      backdropBlur: {
        xs: '2px',
      }
    },
  },
  plugins: [],
}