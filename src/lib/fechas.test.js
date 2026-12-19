import { describe, expect, it, vi, afterEach } from 'vitest';
import { aIso, etiquetaDia, hoyIso, lunesDe, sumarDias } from './fechas';

afterEach(() => vi.useRealTimers());

describe('fechas locales', () => {
  it('hoy a las 22 h sigue siendo hoy (no UTC)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 3, 15, 22, 30));
    expect(hoyIso()).toBe('2027-04-15');
  });
  it('suma días cruzando meses y años', () => {
    expect(sumarDias('2027-02-27', 2)).toBe('2027-03-01');
    expect(sumarDias('2027-12-31', 1)).toBe('2028-01-01');
  });
  it('lunes de la semana (domingo pertenece a la semana anterior)', () => {
    expect(lunesDe('2027-04-15')).toBe('2027-04-12'); // jueves
    expect(lunesDe('2027-04-12')).toBe('2027-04-12');
    expect(lunesDe('2027-04-18')).toBe('2027-04-12'); // domingo
  });
  it('etiqueta legible', () => {
    expect(etiquetaDia('2027-04-15')).toBe('Jue 15/4');
    expect(aIso(new Date(2027, 0, 5))).toBe('2027-01-05');
  });
});
