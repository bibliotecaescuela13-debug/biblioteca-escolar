import { describe, expect, it } from 'vitest';
import { filasLibroInventario, libroPorIsbn, parseInventarioCSV } from './inventario';

describe('parseInventarioCSV (R17)', () => {
  const existentes = [1, 2, 3];
  it('acepta inventario con o sin ceros, ";" de Excel y quita el apóstrofo anti-fórmula', () => {
    const { filas, errores } = parseInventarioCSV("inventario;inventario_anterior;estado_fisico\n000001;'=1234;Regular\n2;;\n", existentes);
    expect(errores).toEqual([]);
    expect(filas).toEqual([
      { inventario: 1, cambios: { inventario_anterior: '=1234', estado_fisico: 'regular' } },
      { inventario: 2, cambios: { inventario_anterior: null } },
    ]);
  });
  it('todo o nada: inexistente, repetido, estado inválido', () => {
    const r = parseInventarioCSV('inventario,inventario_anterior,estado_fisico\n9,x,\n1,a,\n1,b,\n3,,roto\n', existentes);
    expect(r.filas).toEqual([]);
    expect(r.errores).toHaveLength(3);
    expect(r.errores[0]).toMatch(/000009 no existe/);
  });
  it('sin columna inventario', () => {
    expect(parseInventarioCSV('titulo\nx\n', existentes).errores[0]).toMatch(/inventario/);
  });
});

describe('filasLibroInventario (R20)', () => {
  it('formatea y nombra procedencia y baja', () => {
    const [f] = filasLibroInventario([{ inventario: 7, fecha_ingreso: '2027-03-01', procedencia: 'donacion', procedencia_detalle: 'Familia Gómez', estado_fisico: 'bueno', baja_motivo: 'extravio', baja_fecha: '2027-11-30', libros: { titulo: 'T' } }]);
    expect(f).toMatchObject({ inventario: '000007', procedencia: 'Donación', detalle: 'Familia Gómez', baja: 'Extravío (2027-11-30)', inventario_anterior: '' });
  });
});

describe('libroPorIsbn (R15)', () => {
  it('compara ISBN normalizados', () => {
    const libros = [{ id: 'l1', isbn: '978-950-07-1234-5' }, { id: 'l2', isbn: null }];
    expect(libroPorIsbn(libros, '9789500712345')?.id).toBe('l1');
    expect(libroPorIsbn(libros, '')).toBeNull();
    expect(libroPorIsbn(libros, '123')).toBeNull();
  });
});
