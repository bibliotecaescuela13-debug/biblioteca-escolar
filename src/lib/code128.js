// Código de barras Code 128 (spec 008 R12), sin dependencias.
// Cada símbolo son 6 anchos (barra, espacio, barra…) que suman 11 módulos; el stop suma 13.
// Inventarios de 6 dígitos usan el juego C (dos dígitos por símbolo: etiqueta más corta);
// cualquier otro texto ASCII imprimible, el juego B.

const PATRONES = (
  '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 ' +
  '123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 ' +
  '232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 ' +
  '313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 ' +
  '111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 ' +
  '111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 ' +
  '114311 411113 411311 113141 114131 311141 411131 211412 211214 211232'
).split(' ');
export const STOP = '2331112';
const START_B = 104;
const START_C = 105;

// Valores de los símbolos (start, datos, dígito verificador). Lanza si el texto no es codificable.
export function valoresCode128(texto) {
  const t = String(texto ?? '');
  if (!t) throw new Error('Texto vacío');
  let valores;
  if (/^\d+$/.test(t) && t.length % 2 === 0) {
    valores = [START_C, ...t.match(/\d\d/g).map(Number)];
  } else {
    if (!/^[\x20-\x7e]+$/.test(t)) throw new Error('Code 128 B solo admite ASCII imprimible');
    valores = [START_B, ...[...t].map((c) => c.charCodeAt(0) - 32)];
  }
  const suma = valores.reduce((acc, v, i) => acc + v * (i || 1), 0);
  return [...valores, suma % 103];
}

// Anchos alternados barra/espacio (en módulos), con el stop incluido.
export const anchosCode128 = (texto) => [...valoresCode128(texto).map((v) => PATRONES[v]), STOP].join('').split('').map(Number);

// Rectángulos de las barras: [{ x, w }] en módulos, y el ancho total (sin zona de silencio).
export function barrasCode128(texto) {
  const barras = [];
  let x = 0;
  anchosCode128(texto).forEach((w, i) => {
    if (i % 2 === 0) barras.push({ x, w });
    x += w;
  });
  return { barras, ancho: x };
}

export const PATRONES_CODE128 = PATRONES;
