/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        steam: {
          blue: '#3b82f6',
          'blue-light': '#60a5fa',
          'blue-lighter': '#93c5fd',
          'blue-soft': '#dbeafe',
          'blue-pale': '#eff6ff',
          cyan: '#06b6d4',
          'cyan-light': '#22d3ee',
          green: '#10b981',
          amber: '#f59e0b',
          red: '#ef4444',
          orange: '#f97316',
          text: '#0F172A',
          'text-secondary': '#334155',
          'text-muted': 'rgba(51,65,85,0.75)',
          'text-dim': '#475569',
          card: 'rgba(255,255,255,0.6)',
          'card-hover': 'rgba(255,255,255,0.8)',
          border: 'rgba(255,255,255,0.3)',
          'border-hover': 'rgba(59,130,246,0.3)',
        }
      },
      fontFamily: {
        sans: ['Inter', '"HarmonyOS Sans"', '"SF Pro Display"', '"Microsoft YaHei"', '"Segoe UI"', 'Arial', 'sans-serif'],
      },
      backdropBlur: {
        '2xl': '28px',
        '3xl': '40px',
      },
      boxShadow: {
        'card': '0 4px 32px rgba(0,0,0,0.04), 0 1px 4px rgba(0,0,0,0.02), 0 0 0 1px rgba(255,255,255,0.4)',
        'card-hover': '0 16px 48px rgba(0,0,0,0.08), 0 0 0 1px rgba(59,130,246,0.12), 0 0 40px rgba(59,130,246,0.06)',
        'nav': '0 1px 3px rgba(0,0,0,0.03), 0 0 0 1px rgba(255,255,255,0.3)',
        'glow-blue': '0 0 24px rgba(59,130,246,0.15)',
        'glow-cyan': '0 0 24px rgba(6,182,212,0.15)',
        'button': '0 2px 8px rgba(59,130,246,0.12)',
        'button-hover': '0 4px 20px rgba(59,130,246,0.2)',
      },
      borderRadius: {
        '2xl': '16px',
        '3xl': '24px',
      },
      animation: {
        'fade-in': 'fadeIn 0.6s ease-out',
        'slide-up': 'slideUp 0.5s ease-out',
        'float': 'float 6s ease-in-out infinite',
        'glow-pulse': 'glowPulse 3s ease-in-out infinite',
        'shimmer': 'shimmer 2s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        glowPulse: {
          '0%, 100%': { boxShadow: '0 0 20px rgba(59,130,246,0.1)' },
          '50%': { boxShadow: '0 0 40px rgba(59,130,246,0.2)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
    },
  },
  plugins: [],
}