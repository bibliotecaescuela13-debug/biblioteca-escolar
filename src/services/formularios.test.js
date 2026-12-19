import { describe, it, expect } from 'vitest';
import { filaLibro, filaObra, filaPrestamo, formLibro, formPrestamo, formUsuario } from './formularios';

describe('fila → formulario', () => {
  it('null pasa a "" y se ignoran campos extra', () => {
    expect(formUsuario({ id: 'x', nombre: 'Ana', tipo: null, email: null, biblioteca_id: 'b' }))
      .toEqual({ nombre: 'Ana', tipo: 'docente', identificacion: '', grado: '', seccion: '', telefono: '', email: '' });
    expect(formPrestamo({ usuario_id: 'u', libro_id: 'l', notas: null })).toEqual({ usuario_id: 'u', libro_id: 'l', ejemplar_id: '', fecha_devolucion_esperada: '', notas: '' });
    expect(formLibro({ titulo: 'T', cantidad_total: 3 }).cantidad_total).toBe('3');
    expect(formLibro({ titulo: 'T' }).cantidad_total).toBe('1');
  });
});

describe('filaPrestamo', () => {
  const ctx = { usuarios: [{ id: 'u', nombre: 'Ana' }], libros: [{ id: 'l', titulo: 'Martín Fierro' }], hoy: '2027-04-15' };
  it('copia nombre y título (foto histórica)', () => {
    const { fila } = filaPrestamo({ usuario_id: 'u', libro_id: 'l', ejemplar_id: 'e1', fecha_devolucion_esperada: '2027-04-30', notas: '' }, ctx);
    expect(fila).toEqual({ usuario_id: 'u', libro_id: 'l', ejemplar_id: 'e1', usuario_nombre: 'Ana', libro_titulo: 'Martín Fierro', fecha_prestamo: '2027-04-15', fecha_devolucion_esperada: '2027-04-30', estado: 'activo', notas: null });
  });
  it('editar reabre el préstamo; datos inválidos devuelven error', () => {
    expect(filaPrestamo({ usuario_id: 'u', libro_id: 'l' }, { ...ctx, editando: true }).fila.fecha_devolucion_real).toBeNull();
    expect(filaPrestamo({ usuario_id: 'zz', libro_id: 'l' }, ctx).error).toMatch(/válidos/);
  });
});

describe('filaLibro (spec 008: el stock lo calcula la base)', () => {
  const form = { titulo: 'T', autor: '', isbn: '', categoria: '', ubicacion: 'A1', cantidad_total: '3', portada_url: '', signatura: ' 82 HER m ' };
  it('nunca envía stock ni estado; la obra solo en el alta', () => {
    for (const editando of [true, false]) {
      const f = filaLibro(form, { editando, obraId: 'o' });
      expect(['cantidad_total', 'cantidad_disponible', 'estado'].some((k) => k in f)).toBe(false);
      expect(f).toMatchObject({ autor: null, ubicacion: 'A1', signatura: '82 HER m' });
    }
    expect('obra_id' in filaLibro(form, { editando: true, obraId: 'o' })).toBe(false);
    expect(filaLibro(form, { editando: false, obraId: 'o' }).obra_id).toBe('o');
    expect('obra_id' in filaLibro(form, { editando: false, obraId: null })).toBe(false);
  });
});

describe('formLibro / filaObra (clasificación)', () => {
  it('lleva la clasificación de la obra al formulario y vuelve', () => {
    const f = formLibro({ titulo: 'T', obras: { cdu_clase: '8', niveles: ['inicial'], materias: ['Gauchos', 'Pampa'] } });
    expect(f).toMatchObject({ cdu_clase: '8', niveles: ['inicial'], areas: [], materias: 'Gauchos, Pampa', tipo_material: 'libro' });
    expect(filaObra({ ...f, materias: 'Gauchos, , Pampa, Gauchos', cdu: ' ' })).toMatchObject({
      materias: ['Gauchos', 'Pampa'], cdu: null, genero: null, cdu_clase: '8',
    });
  });
});
