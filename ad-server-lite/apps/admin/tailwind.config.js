/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#f8fafc',
        panel: '#ffffff',
        line: '#dbe3f0',
        accent: '#0f766e',
      },
    },
  },
  plugins: [],
};
