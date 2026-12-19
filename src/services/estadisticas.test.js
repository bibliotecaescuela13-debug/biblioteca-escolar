import { describe, it, expect } from 'vitest';
import { deudas, detalleImpresiones, detalleUsos, impresionesPorMes, usosPor } from './estadisticas';

const grupos = [{ id: 'g1', nombre: '4° B' }, { id: 'g2', nombre: '5° A' }];
const usos = [
  { id: 1, grupo_id: 'g1', estado: 'realizado', asistentes: 25, fecha: '2027-04-13', hora_inicio: '09:00:00', hora_fin: '10:00:00' },
  { id: 2, grupo_id: 'g1', estado: 'realizado', asistentes: 20, fecha: '2027-04-06', hora_inicio: '08:00:00', hora_fin: '09:00:00' },
  { id: 3, grupo_id: 'g1', estado: 'cancelado', fecha: '2027-04-07', hora_inicio: '08:00:00', hora_fin: '09:00:00' },
  { id: 4, grupo_id: 'g2', estado: 'ausente', fecha: '2027-04-08', hora_inicio: '08:00:00', hora_fin: '09:00:00' },
  { id: 5, grupo_id: 'g2', estado: 'reservado', fecha: '2027-05-08', hora_inicio: '08:00:00', hora_fin: '09:00:00' },
  { id: 6, grupo_id: 'gx', estado: 'reservado', fecha: '2027-05-09', hora_inicio: '08:00:00', hora_fin: '09:00:00' },
];

describe('usosPor (CA6: coincide con la cuenta de la agenda)', () => {
  it('cuenta sin cancelados, separa realizados y suma asistentes', () => {
    expect(usosPor(usos, 'grupo_id', grupos)).toEqual([
      { nombre: '4° B', realizados: 2, asistentes: 45, ausentes: 0, total: 2 },
      { nombre: '5° A', realizados: 0, asistentes: 0, ausentes: 1, total: 2 },
      { nombre: '(sin dato)', realizados: 0, asistentes: 0, ausentes: 0, total: 1 },
    ]);
  });
});

describe('impresionesPorMes', () => {
  it('agrupa por mes de la fecha ISO, ignora anuladas y meses vacíos', () => {
    const imp = [
      { fecha: '2027-03-31', copias: 10, importe: '500', a_cuenta: false, sin_cargo: false, anulada: false },
      { fecha: '2027-04-01', copias: 4, importe: '200', a_cuenta: true, sin_cargo: false, anulada: false },
      { fecha: '2027-04-02', copias: 3, importe: '0', a_cuenta: false, sin_cargo: true, anulada: false },
      { fecha: '2027-04-03', copias: 50, importe: '2500', a_cuenta: true, sin_cargo: false, anulada: true },
    ];
    const pag = [{ fecha: '2027-05-02', importe: '200', anulado: false }, { fecha: '2027-05-03', importe: '9', anulado: true }];
    expect(impresionesPorMes(imp, pag)).toEqual([
      { mes: 'Mar', copias: 10, sin_cargo: 0, en_el_momento: 500, a_cuenta: 0, pagos: 0 },
      { mes: 'Abr', copias: 7, sin_cargo: 3, en_el_momento: 0, a_cuenta: 200, pagos: 0 },
      { mes: 'May', copias: 0, sin_cargo: 0, en_el_momento: 0, a_cuenta: 0, pagos: 200 },
    ]);
  });
});

describe('deudas y detalles', () => {
  it('deudas: solo saldo positivo, de mayor a menor', () => {
    expect(deudas([{ nombre: 'A', saldo: '100' }, { nombre: 'B', saldo: '-50' }, { nombre: 'C', saldo: '300' }]))
      .toEqual([{ nombre: 'C', saldo: 300 }, { nombre: 'A', saldo: 100 }]);
  });
  it('detalleUsos ordena por fecha y hora con nombres legibles', () => {
    const d = { grupos, espacios: [], servicios: [], usuarios: [] };
    const filas = detalleUsos(usos.slice(0, 2), d);
    expect(filas.map((f) => f.fecha)).toEqual(['2027-04-06', '2027-04-13']);
    expect(filas[0]).toMatchObject({ desde: '08:00', hasta: '09:00', grupo: '4° B', estado: 'realizado', asistentes: 20 });
  });
  it('detalleImpresiones traduce la forma', () => {
    const f = detalleImpresiones([{ fecha: '2027-04-01', usuario_id: 'd1', copias: 2, a_cuenta: true, sin_cargo: false, anulada: false, importe: '100' }], [{ id: 'd1', nombre: 'Ana' }]);
    expect(f[0]).toMatchObject({ persona: 'Ana', forma: 'a cuenta', anulada: 'no' });
  });
});

describe('archivo 2026', () => {
  it('filasExportables quita ids internos y deja los datos', async () => {
    const { filasExportables } = await import('./estadisticas');
    expect(filasExportables([{ id: 'x', biblioteca_id: 'b', usuario_id: 'u', usuario_nombre: 'Ana', cantidad_copias: 3 }]))
      .toEqual([{ usuario_nombre: 'Ana', cantidad_copias: 3 }]);
  });
});
