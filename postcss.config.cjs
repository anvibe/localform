// Converts rem to px so the editor UI is not affected by the host page's root font size.
const remToPx = () => ({
  postcssPlugin: 'localform-rem-to-px',
  Declaration(decl) {
    if (decl.value.includes('rem')) {
      decl.value = decl.value.replace(/(-?\d*\.?\d+)rem\b/g, (_, n) => `${parseFloat(n) * 16}px`);
    }
  },
});
remToPx.postcss = true;

module.exports = {
  plugins: [require('tailwindcss'), remToPx(), require('autoprefixer')],
};
