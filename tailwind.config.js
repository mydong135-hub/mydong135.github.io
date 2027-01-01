/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          base: '#0A0B0D',
          surface: '#141619',
          elevated: '#1B1E23',
          hover: '#22262C',
        },
        border: {
          subtle: '#23262B',
          strong: '#32363E',
        },
        accent: {
          mint: '#10B981',
          mintSoft: 'rgba(16, 185, 129, 0.14)',
          blue: '#38BDF8',
          lime: '#84CC16',
          amber: '#F59E0B',
          rose: '#EF4444',
          purple: '#A78BFA',
        },
      },
      fontFamily: {
        sans: [
          'Pretendard Variable',
          'Pretendard',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Noto Sans KR',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
