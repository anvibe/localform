/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./entrypoints/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: {
        lf: {
          bg: '#18181B',
          bg2: '#27272A',
          input: '#303036',
          border: '#3F3F46',
          text: '#FAFAFA',
          muted: '#A1A1AA',
          accent: '#8B5CF6',
          accentHover: '#7C3AED',
        },
      },
      fontFamily: {
        ui: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        mono: ['"SF Mono"', 'ui-monospace', 'Menlo', 'monospace'],
      },
    },
  },
};
