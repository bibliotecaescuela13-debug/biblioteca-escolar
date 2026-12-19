import { describe, expect, it } from 'vitest';
import { agruparPorCurso, cursoDe, diasEntre, rankingAperturas, textoRecordatorio, vencidosDe } from './vencidos';

const usuarios = [
  { id: 'u1', tipo: 'estudiante', grado: '4', seccion: 'A' },
  { id: 'u2', tipo: 'docente' },
  { id: 'u3', tipo: 'estudiante' },
];
const P = (id, usuario_id, vence, estado = 'activo') => ({ id, usuario_id, usuario_nombre: id, libro_titulo: `L${id}`, fecha_prestamo: '2027-03-01', fecha_devolucion_esperada: vence, estado });

describe('vencidos (spec 009)', () => {
  it('días sin problemas de huso horario ni cambio de mes', () => {
    expect(diasEntre('2027-02-27', '2027-03-02')).toBe(3);
  });
  it('curso por grado y sección, o por tipo', () => {
    expect(cursoDe(usuarios[0])).toBe('Estudiantes 4° "A"');
    expect(cursoDe(usuarios[1])).toBe('Docentes');
    expect(cursoDe(usuarios[2])).toBe('Estudiantes sin curso');
    expect(cursoDe(null)).toBe('Sin datos del usuario');
  });
  it('solo no devueltos con fecha pasada; el que vence hoy no cuenta; ordena por atraso', () => {
    const prestamos = [P('a', 'u1', '2027-04-10'), P('b', 'u2', '2027-04-01'), P('c', 'u1', '2027-04-15'), P('d', 'u1', '2027-01-01', 'devuelto'), P('e', 'x', '2027-04-14', 'vencido')];
    const v = vencidosDe(prestamos, usuarios, '2027-04-15');
    expect(v.map((x) => [x.id, x.dias])).toEqual([['b', 14], ['a', 5], ['e', 1]]);
    expect(agruparPorCurso(v).map((g) => [g.curso, g.items.length])).toEqual([['Docentes', 1], ['Estudiantes 4° "A"', 1], ['Sin datos del usuario', 1]]);
  });
  it('recordatorio con fechas argentinas', () => {
    const t = textoRecordatorio({ curso: 'Estudiantes 4° "A"', items: [P('Ana', 'u1', '2027-04-10')] }, 'Mariano Moreno', '2027-04-15');
    expect(t.split('\n')[0]).toBe('Mariano Moreno — libros para devolver (Estudiantes 4° "A", al 15/04/2027):');
    expect(t).toContain('• Ana: «LAna» (vencía el 10/04/2027)');
  });
});

describe('rankingAperturas', () => {
  it('total, top ordenado y activos sin abrir', () => {
    const r = rankingAperturas([{ id: 1, aperturas: 3, activo: true }, { id: 2, aperturas: 0, activo: true }, { id: 3, aperturas: 9, activo: false }]);
    expect(r.total).toBe(12);
    expect(r.top.map((x) => x.id)).toEqual([3, 1]);
    expect(r.sinAbrir).toBe(1);
  });
});
