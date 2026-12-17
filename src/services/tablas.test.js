import { describe, expect, it } from 'vitest';
import { TABLAS_ADMIN, TABLAS_AFECTADAS } from './tablas';

describe('TABLAS_AFECTADAS (spec 004 R4)', () => {
  it('cada módulo recarga su propia tabla y solo tablas conocidas', () => {
    for (const [tabla, afectadas] of Object.entries(TABLAS_AFECTADAS)) {
      expect(afectadas).toContain(tabla);
      afectadas.forEach((t) => expect(TABLAS_ADMIN).toContain(t));
    }
  });

  it('un préstamo recarga libros (stock por trigger)', () => {
    expect(TABLAS_AFECTADAS.prestamos).toContain('libros');
  });
});
