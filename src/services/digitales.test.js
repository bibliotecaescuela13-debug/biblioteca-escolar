import { describe, expect, it } from 'vitest';
import { esUrlSegura, textoReporteSocios, unirCatalogo } from './digitales';
import { filtrarCatalogo } from './catalogo';

describe('unirCatalogo (R22–R23)', () => {
  const libros = [{ id: 'l1', titulo: 'Martín Fierro', obra_id: 'o1', obras: { niveles: ['secundario'] } }, { id: 'l2', titulo: 'Atlas', obra_id: null }];
  const recursos = [
    { id: 'r1', obra_id: 'o1', formato: 'audiolibro', obras: { titulo: 'Martín Fierro' } },
    { id: 'r2', obra_id: 'o2', formato: 'pelicula', obras: { titulo: 'Corazón', autor: 'De Amicis', niveles: ['segundo_ciclo'] } },
    { id: 'r3', obra_id: 'o2', formato: 'libro_digital', obras: { titulo: 'Corazón' } },
  ];
  const items = unirCatalogo(libros, recursos);
  it('una ficha por obra: libro con su recurso y obra solo digital aparte', () => {
    expect(items.map((i) => i.titulo)).toEqual(['Atlas', 'Corazón', 'Martín Fierro']);
    expect(items.find((i) => i.id === 'l1').recursos.map((r) => r.id)).toEqual(['r1']);
    expect(items.find((i) => i.titulo === 'Corazón')).toMatchObject({ fisico: false, autor: 'De Amicis' });
    expect(items.find((i) => i.titulo === 'Corazón').recursos).toHaveLength(2);
  });
  it('los filtros del OPAC devuelven físicos y digitales juntos (CA5)', () => {
    expect(filtrarCatalogo(items, { nivel: 'segundo_ciclo' }).map((i) => i.titulo)).toEqual(['Corazón']);
    expect(filtrarCatalogo(items, { soporte: 'digital' }).map((i) => i.titulo)).toEqual(['Corazón', 'Martín Fierro']);
    expect(filtrarCatalogo(items, { soporte: 'fisico' }).map((i) => i.titulo)).toEqual(['Atlas', 'Martín Fierro']);
  });
});

describe('textoReporteSocios (R24c)', () => {
  const filas = [{ email: 'a@x.com' }, { email: 'b@x.com' }, { email: 'c@x.com', baja_en: '2027-03-05' }];
  it('todos: uno por línea, separados por coma, sin bajas', () => {
    expect(textoReporteSocios(filas)).toBe('a@x.com,\nb@x.com\n');
  });
  it('desde una fecha: altas y bajas en secciones', () => {
    const t = textoReporteSocios(filas, '2027-03-01');
    expect(t).toContain('DAR ACCESO (altas desde 2027-03-01): 2\na@x.com,\nb@x.com');
    expect(t).toContain('QUITAR ACCESO (bajas desde 2027-03-01): 1\nc@x.com');
  });
  it('vacío no rompe', () => {
    expect(textoReporteSocios([])).toBe('\n');
  });
});

describe('esUrlSegura (R25)', () => {
  it('solo https sin espacios', () => {
    expect(esUrlSegura('https://drive.google.com/x')).toBe(true);
    expect(esUrlSegura('http://x.com')).toBe(false);
    expect(esUrlSegura('javascript:alert(1)')).toBe(false);
    expect(esUrlSegura('https://a b')).toBe(false);
  });
});
