import { describe, expect, it, vi } from 'vitest';
vi.mock('../lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: false }));
import { mensajeDeError, proponerAnioSiguiente, tarifaVigente, validarAnio, validarFranja } from './configuracion';

const franjas = [
  { id: 'a', turno_id: 'm', nombre: '1ª hora', hora_inicio: '08:00:00', hora_fin: '08:40:00' },
  { id: 'b', turno_id: 'm', nombre: '2ª hora', hora_inicio: '08:40:00', hora_fin: '09:20:00' },
];

describe('validarFranja', () => {
  it('acepta una franja contigua y la misma hora en otro turno', () => {
    expect(validarFranja({ turno_id: 'm', nombre: '3ª', hora_inicio: '09:20', hora_fin: '10:00' }, franjas)).toBeNull();
    expect(validarFranja({ turno_id: 't', nombre: 'x', hora_inicio: '08:00', hora_fin: '09:00' }, franjas)).toBeNull();
  });
  it('rechaza superposición, horas invertidas y nombre vacío', () => {
    expect(validarFranja({ turno_id: 'm', nombre: 'x', hora_inicio: '08:30', hora_fin: '09:00' }, franjas)).toMatch(/1ª hora/);
    expect(validarFranja({ turno_id: 'm', nombre: 'x', hora_inicio: '10:00', hora_fin: '09:00' }, franjas)).toMatch(/posterior/);
    expect(validarFranja({ turno_id: 'm', nombre: ' ', hora_inicio: '10:00', hora_fin: '11:00' }, franjas)).toMatch(/nombre/);
  });
  it('al editar no choca consigo misma', () => {
    expect(validarFranja({ ...franjas[0], hora_fin: '08:30' }, franjas)).toBeNull();
  });
});

describe('validarAnio', () => {
  it('valida año y fechas', () => {
    expect(validarAnio({ anio: 2027, fecha_inicio: '2027-03-01', fecha_fin: '2027-12-17' })).toBeNull();
    expect(validarAnio({ anio: 2027, fecha_inicio: '2027-12-01', fecha_fin: '2027-03-01' })).toMatch(/posterior/);
  });
});

describe('tarifaVigente', () => {
  const tarifas = [
    { tipo_impresion: 'color', tipo_usuario: 'docente', precio: 100, vigente_desde: '2027-03-01' },
    { tipo_impresion: 'color', tipo_usuario: 'docente', precio: 150, vigente_desde: '2027-05-01' },
  ];
  it('elige la más reciente a la fecha', () => {
    expect(tarifaVigente(tarifas, 'color', 'docente', '2027-04-10').precio).toBe(100);
    expect(tarifaVigente(tarifas, 'color', 'docente', '2027-06-01').precio).toBe(150);
    expect(tarifaVigente(tarifas, 'color', 'docente', '2027-01-01')).toBeNull();
  });
});

describe('proponerAnioSiguiente y mensajeDeError', () => {
  it('corre las fechas un año', () => {
    expect(proponerAnioSiguiente([{ anio: 2027, fecha_inicio: '2027-03-01', fecha_fin: '2027-12-17' }]))
      .toEqual({ anio: 2028, fecha_inicio: '2028-03-01', fecha_fin: '2028-12-17' });
  });
  it('traduce errores de Postgres', () => {
    expect(mensajeDeError({ code: '23503' })).toMatch(/desactivalo/);
    expect(mensajeDeError({ code: '23P01' })).toMatch(/superpone/);
  });
});
