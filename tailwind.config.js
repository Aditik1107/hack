/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: 'rgb(var(--bg-primary-rgb) / <alpha-value>)',
          secondary: 'rgb(var(--bg-secondary-rgb) / <alpha-value>)',
          card: 'rgb(var(--bg-card-rgb) / <alpha-value>)',
          inset: 'rgb(var(--bg-inset-rgb) / <alpha-value>)',
        },
        accent: {
          primary: '#C8FF2E',
          secondary: '#D1D5DB',
          highlight: '#C8FF2E',
        },
        silver: {
          100: '#F3F4F6',
          200: '#E5E7EB',
          300: '#D1D5DB',
          400: '#9CA3AF',
          500: '#6B7280',
        },
        limeaccent: {
          DEFAULT: '#C8FF2E',
          soft: '#DCFF6B',
          deep: '#4D7C0F',
        },
        text: {
          main: 'rgb(var(--text-main-rgb) / <alpha-value>)',
          soft: 'rgb(var(--text-soft-rgb) / <alpha-value>)',
          muted: 'rgb(var(--text-muted-rgb) / <alpha-value>)',
        },
        line: {
          subtle: 'rgb(var(--border-rgb) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        'glow-lime': '0 0 28px -8px rgba(200, 255, 46, 0.45)',
        'glow-silver': '0 0 28px -8px rgba(229, 231, 235, 0.28)',
        'glow-purple': '0 0 28px -10px rgba(229, 231, 235, 0.25)',
        'glow-cyan': '0 0 28px -10px rgba(200, 255, 46, 0.3)',
        'glow-mint': '0 0 28px -8px rgba(200, 255, 46, 0.35)',
        glass: 'var(--shadow-glass)',
      },
      backgroundImage: {
        'merit-gradient': 'linear-gradient(135deg, #E5E7EB 0%, #9CA3AF 100%)',
        'merit-gradient-soft':
          'linear-gradient(135deg, rgba(229, 231, 235, 0.12) 0%, rgba(200, 255, 46, 0.1) 100%)',
      },
      animation: {
        'pulse-slow': 'pulse 6s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        float: 'float 6s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
      },
    },
  },
  plugins: [],
};
