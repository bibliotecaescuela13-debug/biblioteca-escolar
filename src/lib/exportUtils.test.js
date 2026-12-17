import { describe, expect, it } from 'vitest';
import { escapeCsvValue, parseCSV, parseCSVRows, parseUsuariosCSV, toCsvString } from './exportUtils';

describe('escapeCsvValue (spec 002 R1, R2)', () => {
  it.each(['=1+1', '+54', '-2', '@SUM(A1)', '\tx', '\rx'])('neutraliza fórmula %j', (v) => {
    expect(escapeCsvValue(v).replace(/^"/, '').startsWith("'")).toBe(true);
  });

  it('entrecomilla comas, comillas y saltos de línea', () => {
    expect(escapeCsvValue('Pérez, Juan')).toBe('"Pérez, Juan"');
    expect(escapeCsvValue('dijo "hola"')).toBe('"dijo ""hola"""');
    expect(escapeCsvValue('a\nb')).toBe('"a\nb"');
  });

  it('convierte null/undefined en vacío y deja texto normal igual', () => {
    expect(escapeCsvValue(null)).toBe('');
    expect(escapeCsvValue(undefined)).toBe('');
    expect(escapeCsvValue('Ana')).toBe('Ana');
    expect(escapeCsvValue(3)).toBe('3');
  });
});

describe('parseCSV (spec 002 R3)', () => {
  it('respeta campos entrecomillados y CRLF', () => {
    const rows = parseCSV('nombre,tipo\r\n"Pérez, Juan",docente\r\n');
    expect(rows).toEqual([{ nombre: 'Pérez, Juan', tipo: 'docente' }]);
  });

  it('maneja comillas escapadas, saltos dentro de campos, BOM y filas vacías', () => {
    const rows = parseCSVRows('\ufeffa,b\n"x ""y""","l1\nl2"\n\n');
    expect(rows).toEqual([['a', 'b'], ['x "y"', 'l1\nl2']]);
  });

  it('detecta punto y coma como separador', () => {
    expect(parseCSV('nombre;tipo\nAna;padre')).toEqual([{ nombre: 'Ana', tipo: 'padre' }]);
  });

  it('ida y vuelta: lo exportado se vuelve a leer igual', () => {
    const data = [{ nombre: 'Pérez, Juan', email: 'a@b.c' }];
    expect(parseCSV(toCsvString(data))).toEqual(data);
  });
});

describe('parseUsuariosCSV (spec 002 R4, R5)', () => {
  it('CA2: importa nombre con coma', () => {
    const { rows, errors } = parseUsuariosCSV('nombre,tipo\n"Pérez, Juan",docente');
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({ nombre: 'Pérez, Juan', tipo: 'docente' });
  });

  it('CA3: tipo inválido rechaza todo el archivo con número de fila', () => {
    const { rows, errors } = parseUsuariosCSV('nombre,tipo\nAna,docente\nLuis,alumno');
    expect(rows).toEqual([]);
    expect(errors).toEqual(['fila 3: tipo inválido "alumno" (use docente, padre, estudiante)']);
  });

  it('exige nombre', () => {
    expect(parseUsuariosCSV('nombre,tipo\n,docente').errors).toEqual(['fila 2: falta el nombre']);
  });

  it('ignora columnas desconocidas, normaliza tipo y vacíos a null', () => {
    const { rows } = parseUsuariosCSV('Nombre,TIPO,id,grado\nAna, Estudiante ,99,');
    expect(rows).toEqual([
      { nombre: 'Ana', tipo: 'estudiante', identificacion: null, grado: null, seccion: null, telefono: null, email: null },
    ]);
  });
});
