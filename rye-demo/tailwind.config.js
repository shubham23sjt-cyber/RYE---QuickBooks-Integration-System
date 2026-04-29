/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        rye: {
          bg: '#0a0c10',
          surface: '#111318',
          'surface-2': '#1a1d24',
          border: '#252830',
          'border-light': '#2e3240',
          accent: '#4f9ef8',
          'accent-dim': '#1e3a5f',
          success: '#34d399',
          'success-dim': '#064e3b',
          warning: '#fbbf24',
          'warning-dim': '#451a03',
          danger: '#f87171',
          'danger-dim': '#450a0a',
          text: {
            primary: '#f1f5f9',
            secondary: '#8b9ab0',
            muted: '#4a5568',
          }
        }
      },
      fontFamily: {
        display: ['Syne', 'sans-serif'],
        body: ['DM Sans', 'sans-serif'],
        mono: ['DM Mono', 'monospace'],
      },
      animation: {
        'shimmer': 'shimmer 2s infinite linear',
        'float': 'float 6s ease-in-out infinite',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        }
      }
    },
  },
  plugins: [],
}
