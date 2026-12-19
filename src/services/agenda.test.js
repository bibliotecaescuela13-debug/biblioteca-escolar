import { describe, expect, it, vi } from 'vitest';
vi.mock('../lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: false }));
import { choqueCon, estadoVisible, franjasLibres, seSuperponen, validarUso } from './agenda';

const u = (id, ini, fin, estado = 'reservado') => ({ id, hora_inicio: ini, hora_fin: fin, estado });

describe('superposición (R13)', () => {
  it('contiguos no chocan; solapados sí', () => {
    expect(seSuperponen(u(1, '08:00', '08:40'), u(2, '08:40:00', '09:20:00'))).toBe(false);
    expect(seSuperponen(u(1, '08:40', '09:20'), u(2, '09:00', '10:00'))).toBe(true);
  });
  it('ignora cancelados y a sí mismo', () => {
    const dia = [u('a', '09:00', '10:00', 'cancelado'), u('b', '10:00', '11:00')];
    expect(choqueCon(u(null, '09:30', '10:00'), dia)).toBeNull();
    expect(choqueCon(u('b', '10:15', '10:45'), dia)).toBeNull();
    expect(choqueCon(u(null, '10:30', '11:30'), dia).id).toBe('b');
  });
});

describe('estadoVisible (R15) y franjasLibres', () => {
  it('reserva pasada sin confirmar = pendiente', () => {
    expect(estadoVisible({ estado: 'reservado', fecha: '2027-04-14' }, '2027-04-15')).toBe('pendiente');
    expect(estadoVisible({ estado: 'reservado', fecha: '2027-04-15' }, '2027-04-15')).toBe('reservado');
    expect(estadoVisible({ estado: 'realizado', fecha: '2027-04-01' }, '2027-04-15')).toBe('realizado');
  });
  it('solo ofrece franjas sin ocupar', () => {
    const franjas = [{ id: 'f1', hora_inicio: '08:00', hora_fin: '09:00' }, { id: 'f2', hora_inicio: '09:00', hora_fin: '10:00' }];
    expect(franjasLibres(franjas, [u('x', '08:40', '09:20')]).map((f) => f.id)).toEqual([]);
    expect(franjasLibres(franjas, [u('x', '08:00', '09:00')]).map((f) => f.id)).toEqual(['f2']);
  });
});

describe('validarUso', () => {
  const ok = { grupo_id: 'g', servicio_id: 's', docente_id: 'd', hora_inicio: '08:00', hora_fin: '08:40', fecha: '2027-04-15', asistentes: '' };
  const anio = { anio: 2027, fecha_inicio: '2027-03-01', fecha_fin: '2027-12-17' };
  it('acepta un uso completo y rechaza faltantes, horas invertidas y fuera de año', () => {
    expect(validarUso(ok, anio)).toBeNull();
    expect(validarUso({ ...ok, docente_id: '' }, anio)).toMatch(/docente/);
    expect(validarUso({ ...ok, hora_fin: '07:00' }, anio)).toMatch(/posterior/);
    expect(validarUso({ ...ok, fecha: '2028-01-05' }, anio)).toMatch(/fuera del año/);
    expect(validarUso({ ...ok, asistentes: '2.5' }, anio)).toMatch(/entero/);
  });
});
