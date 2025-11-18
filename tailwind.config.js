/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Primary Palette
        primary: {
          50: '#fdf4f7',
          100: '#fce8ef',
          200: '#f9d0de',
          300: '#f4a8c4',
          400: '#ec759f',
          500: '#e14d7f',
          600: '#d22e63',
          700: '#b01e4a',
          800: '#921b3f',
          900: '#7b1a38',
        },
        // Royal Colors
        royal: {
          purple: '#6B46C1',
          gold: '#D4A574',
          cream: '#FFF8F0',
          dark: '#2D1B69',
        },
        // Card Character Colors
        card: {
          guard: '#3B82F6',
          priest: '#10B981',
          baron: '#8B5CF6',
          handmaid: '#F59E0B',
          prince: '#EC4899',
          king: '#EF4444',
          countess: '#06B6D4',
          princess: '#F472B6',
        },
        // Base Colors
        parchment: '#FAF7F2',
        ink: '#1A0F1F',
        waxSeal: '#B91C1C',
      },
      fontFamily: {
        display: ['Cinzel', 'Noto Serif TC', 'serif'],
        body: ['Crimson Text', 'Noto Sans TC', 'sans-serif'],
        japanese: ['Shippori Mincho', 'Noto Serif JP', 'serif'],
      },
      animation: {
        'float': 'float 6s ease-in-out infinite',
        'glow': 'glow 2s ease-in-out infinite',
        'shimmer': 'shimmer 3s ease-in-out infinite',
        'deal-card': 'dealCard 0.6s cubic-bezier(0.68, -0.55, 0.265, 1.55)',
        'flip-card': 'flipCard 0.8s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
        'pulse-glow': 'pulseGlow 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'sakura-fall': 'sakuraFall 10s linear infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-20px)' },
        },
        glow: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.5' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-1000px 0' },
          '100%': { backgroundPosition: '1000px 0' },
        },
        dealCard: {
          '0%': {
            transform: 'translateY(-100vh) rotateZ(45deg)',
            opacity: '0',
          },
          '50%': {
            transform: 'translateY(0) rotateZ(-5deg)',
          },
          '100%': {
            transform: 'translateY(0) rotateZ(0)',
            opacity: '1',
          },
        },
        flipCard: {
          '0%': { transform: 'rotateY(0)' },
          '100%': { transform: 'rotateY(180deg)' },
        },
        pulseGlow: {
          '0%, 100%': {
            boxShadow: '0 0 20px rgba(225, 77, 127, 0.5)',
          },
          '50%': {
            boxShadow: '0 0 40px rgba(225, 77, 127, 0.8)',
          },
        },
        sakuraFall: {
          '0%': {
            transform: 'translateY(-100vh) translateX(0) rotate(0deg)',
            opacity: '0',
          },
          '10%': { opacity: '1' },
          '90%': { opacity: '1' },
          '100%': {
            transform: 'translateY(100vh) translateX(100px) rotate(360deg)',
            opacity: '0',
          },
        },
      },
      backgroundImage: {
        'royal-gradient': 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        'parchment-texture': "url('/assets/textures/parchment.png')",
        'silk-pattern': "url('/assets/textures/silk.png')",
      },
      boxShadow: {
        'card': '0 4px 6px -1px rgba(107, 70, 193, 0.1), 0 2px 4px -1px rgba(107, 70, 193, 0.06)',
        'card-hover': '0 20px 25px -5px rgba(107, 70, 193, 0.15), 0 10px 10px -5px rgba(107, 70, 193, 0.04)',
        'glow': '0 0 30px rgba(225, 77, 127, 0.3)',
        'inner-glow': 'inset 0 0 20px rgba(225, 77, 127, 0.2)',
      },
      backdropBlur: {
        'xs': '2px',
      },
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
    require('@tailwindcss/typography'),
    // Custom plugin for special effects
    function({ addUtilities }) {
      const newUtilities = {
        '.text-stroke': {
          '-webkit-text-stroke': '1px currentColor',
          '-webkit-text-fill-color': 'transparent',
        },
        '.writing-vertical': {
          'writing-mode': 'vertical-rl',
          'text-orientation': 'mixed',
        },
        '.perspective-1000': {
          'perspective': '1000px',
        },
        '.transform-3d': {
          'transform-style': 'preserve-3d',
        },
      }
      addUtilities(newUtilities)
    },
  ],
}