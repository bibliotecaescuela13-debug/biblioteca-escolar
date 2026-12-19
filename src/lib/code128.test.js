import { describe, expect, it } from 'vitest';
import { PATRONES_CODE128, STOP, anchosCode128, barrasCode128, valoresCode128 } from './code128';

describe('Code 128', () => {
  it('la tabla tiene 106 patrones de 11 módulos y el stop 13', () => {
    expect(PATRONES_CODE128).toHaveLength(106);
    PATRONES_CODE128.forEach((p) => expect([...p].reduce((a, c) => a + Number(c), 0)).toBe(11));
    expect([...STOP].reduce((a, c) => a + Number(c), 0)).toBe(13);
  });
  it('inventario de 6 dígitos usa el juego C con verificador correcto', () => {
    // 105 + 0·1 + 0·2 + 42·3 = 231 → 231 mod 103 = 25
    expect(valoresCode128('000042')).toEqual([105, 0, 0, 42, 25]);
  });
  it('texto general usa el juego B', () => {
    // "PJJ123C": 104+48·1+42·2+42·3+17·4+18·5+19·6+35·7 = 879 → 879 mod 103 = 55 (contrastado con jsbarcode)
    expect(valoresCode128('PJJ123C').at(-1)).toBe(55);
    expect(valoresCode128('123')[0]).toBe(104); // impar: juego B
  });
  it('ancho: 11 por símbolo + 13 del stop; empieza y termina en barra', () => {
    const { barras, ancho } = barrasCode128('000042');
    expect(ancho).toBe(5 * 11 + 13);
    expect(barras[0].x).toBe(0);
    expect(anchosCode128('000042').length % 2).toBe(1);
  });
  it('rechaza vacío y no ASCII', () => {
    expect(() => valoresCode128('')).toThrow();
    expect(() => valoresCode128('ñ')).toThrow();
  });
});
