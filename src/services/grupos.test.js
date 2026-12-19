import { describe, expect, it, vi } from 'vitest';
vi.mock('../lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: false }));
import { avanzarGrado, nombreGrupo, proponerCopia, validarNombres } from './grupos';

describe('nombreGrupo y avanzarGrado', () => {
  it('arma el nombre visible', () => {
    expect(nombreGrupo('4', 'B')).toBe('4° B');
    expect(nombreGrupo('Sala de 5', 'Verde')).toBe('Sala de 5 Verde');
    expect(nombreGrupo('', 'Coro')).toBe('Coro');
  });
  it('avanza solo grados numéricos', () => {
    expect(avanzarGrado('4')).toBe('5');
    expect(avanzarGrado('Sala de 5')).toBe('Sala de 5');
  });
});

describe('proponerCopia (R4)', () => {
  const origen = [
    { tipo: 'grado', grado: '4', seccion: 'B', nombre: '4° B', turno_id: 'tm', docente_id: 'd1', integrantes: 28, activo: true },
    { tipo: 'grado', grado: '6', seccion: 'A', nombre: '6° A "Los Pumas"', turno_id: 'tm', docente_id: 'd2', integrantes: 25, activo: true },
    { tipo: 'especial', grado: null, seccion: null, nombre: 'Coro', turno_id: null, docente_id: 'd3', integrantes: 15, activo: true },
    { tipo: 'grado', grado: '2', seccion: 'C', nombre: '2° C', activo: false },
  ];
  it('avanza grados, respeta nombres propios, no copia docentes ni inactivos', () => {
    const p = proponerCopia(origen);
    expect(p).toHaveLength(3);
    expect(p[0]).toMatchObject({ grado: '5', nombre: '5° B', docente_id: null, incluir: true });
    expect(p[1].nombre).toBe('6° A "Los Pumas"');
    expect(p[2]).toMatchObject({ tipo: 'especial', nombre: 'Coro' });
  });
});

describe('validarNombres (R9)', () => {
  it('detecta vacíos y repetidos sin importar mayúsculas', () => {
    expect(validarNombres([{ nombre: '5° B' }], [{ nombre: '4° B' }])).toBeNull();
    expect(validarNombres([{ nombre: '4° b' }], [{ nombre: '4° B' }])).toMatch(/ya existe/);
    expect(validarNombres([{ nombre: 'X' }, { nombre: 'x ' }], [])).toMatch(/ya existe/);
    expect(validarNombres([{ nombre: ' ' }], [])).toMatch(/sin nombre/);
  });
});
