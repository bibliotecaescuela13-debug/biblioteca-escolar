// Genera src/styles/temas.css a partir de la paleta oficial de Tailwind (spec 006 R21).
// Uso: node scripts/generar-temas.mjs
// Cada tema define tres escalas (primario, secundario, acento) como tripletes RGB,
// para que Tailwind pueda usar opacidades: rgb(var(--primario-500) / <alpha-value>).
import colors from 'tailwindcss/colors.js';
import { writeFileSync } from 'node:fs';

export const TEMAS = {
  calido: { primario: 'amber', secundario: 'orange', acento: 'red' }, // paleta original
  bosque: { primario: 'emerald', secundario: 'green', acento: 'teal' },
  oceano: { primario: 'sky', secundario: 'blue', acento: 'indigo' },
  uva: { primario: 'violet', secundario: 'purple', acento: 'fuchsia' },
};

const PASOS = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');

let css = '/* Generado por scripts/generar-temas.mjs — no editar a mano. */\n';
for (const [tema, escalas] of Object.entries(TEMAS)) {
  const selector = tema === 'calido' ? `:root, [data-tema="calido"]` : `[data-tema="${tema}"]`;
  css += `\n${selector} {\n`;
  for (const [rol, paleta] of Object.entries(escalas)) {
    for (const paso of PASOS) css += `  --${rol}-${paso}: ${rgb(colors[paleta][paso])};\n`;
  }
  css += '}\n';
}
writeFileSync(new URL('../src/styles/temas.css', import.meta.url), css);
console.log('temas.css generado:', Object.keys(TEMAS).join(', '));
