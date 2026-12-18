/** @type {import('tailwindcss').Config} */

// Colores temáticos (spec 006 R21): cada escala lee variables CSS de src/styles/temas.css,
// que cambian según data-tema en <html>. Así un mismo build sirve para los 4 temas.
const PASOS = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'];
const escala = (rol) =>
  Object.fromEntries(PASOS.map((p) => [p, `rgb(var(--${rol}-${p}) / <alpha-value>)`]));

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primario: escala('primario'),
        secundario: escala('secundario'),
        acento: escala('acento'),
      },
    },
  },
  plugins: [],
}
