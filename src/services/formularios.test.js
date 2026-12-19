import { describe, it, expect } from 'vitest';
import { filaLibro, filaPrestamo, formLibro, formPrestamo, formUsuario } from './formularios';

describe('fila → formulario', () => {
  it('null pasa a "" y se ignoran campos extra', () => {
    expect(formUsuario({ id: 'x', nombre: 'Ana', tipo: null, email: null, biblioteca_id: 'b' }))
      .toEqual({ nombre: 'Ana', tipo: 'docente', identificacion: '', grado: '', seccion: '', telefono: '', email: '' });
    expect(formPrestamo({ usuario_id: 'u', libro_id: 'l', notas: null })).toEqual({ usuario_id: 'u', libro_id: 'l', fecha_devolucion_esperada: '', notas: '' });
    expect(formLibro({ titulo: 'T', cantidad_total: 3 }).cantidad_total).toBe('3');
    expect(formLibro({ titulo: 'T' }).cantidad_total).toBe('1');
  });
});

describe('filaPrestamo', () => {
  const ctx = { usuarios: [{ id: 'u', nombre: 'Ana' }], libros: [{ id: 'l', titulo: 'Martín Fierro' }], hoy: '2027-04-15' };
  it('copia nombre y título (foto histórica)', () => {
    const { fila } = filaPrestamo({ usuario_id: 'u', libro_id: 'l', fecha_devolucion_esperada: '2027-04-30', notas: '' }, ctx);
    expect(fila).toEqual({ usuario_id: 'u', libro_id: 'l', usuario_nombre: 'Ana', libro_titulo: 'Martín Fierro', fecha_prestamo: '2027-04-15', fecha_devolucion_esperada: '2027-04-30', estado: 'activo', notas: null });
  });
  it('editar reabre el préstamo; datos inválidos devuelven error', () => {
    expect(filaPrestamo({ usuario_id: 'u', libro_id: 'l' }, { ...ctx, editando: true }).fila.fecha_devolucion_real).toBeNull();
    expect(filaPrestamo({ usuario_id: 'zz', libro_id: 'l' }, ctx).error).toMatch(/válidos/);
  });
});

describe('filaLibro (regla 2: el stock lo maneja la base)', () => {
  const form = { titulo: 'T', autor: '', isbn: '', categoria: '', ubicacion: 'A1', cantidad_total: '3', portada_url: '' };
  it('editar NO envía cantidad_disponible, estado ni obra', () => {
    const f = filaLibro(form, { editando: true, obraId: 'o' });
    expect('cantidad_disponible' in f || 'estado' in f || 'obra_id' in f).toBe(false);
    expect(f).toMatchObject({ cantidad_total: 3, autor: null, ubicacion: 'A1' });
  });
  it('alta arranca con todo disponible y vincula la obra si se eligió', () => {
    expect(filaLibro(form, { editando: false, obraId: 'o' })).toMatchObject({ cantidad_disponible: 3, estado: 'disponible', obra_id: 'o' });
    expect('obra_id' in filaLibro(form, { editando: false, obraId: null })).toBe(false);
  });
});
