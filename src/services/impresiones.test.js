import { describe, it, expect } from 'vitest';
import { estimarImporte, filaImpresion, resumenAnio, saldoDe, validarImpresion, validarMotivo, validarPago } from './impresiones';

const tarifas = [
  { id: 't1', tipo_impresion: 'blanco_negro', tipo_usuario: 'docente', precio: '50', vigente_desde: '2027-01-01' },
  { id: 't2', tipo_impresion: 'blanco_negro', tipo_usuario: 'docente', precio: '80', vigente_desde: '2027-07-01' },
  { id: 't3', tipo_impresion: 'blanco_negro', tipo_usuario: 'comunidad', precio: '100', vigente_desde: '2027-01-01' },
];
const docente = { id: 'd1', tipo: 'docente' };
const padre = { id: 'p1', tipo: 'padre' };
const anio = { anio: 2027, fecha_inicio: '2027-03-01', fecha_fin: '2027-12-20' };
const base = { fecha: '2027-04-15', copias: '10', tipo_impresion: 'blanco_negro', forma: 'en_el_momento', motivo_sin_cargo: '' };
const ctx = (extra = {}) => ({ tarifas, saldos: [], tope: null, anio, ...extra });

describe('estimarImporte', () => {
  it('usa la tarifa vigente a la fecha', () => {
    expect(estimarImporte(base, docente, tarifas).importe).toBe(500);
    expect(estimarImporte({ ...base, fecha: '2027-08-01' }, docente, tarifas).importe).toBe(800);
  });
  it('comunidad usa su tarifa; sin cargo es 0; sin tarifa es null', () => {
    expect(estimarImporte(base, padre, tarifas).importe).toBe(1000);
    expect(estimarImporte({ ...base, forma: 'sin_cargo' }, padre, tarifas).importe).toBe(0);
    expect(estimarImporte({ ...base, tipo_impresion: 'color' }, docente, tarifas).importe).toBeNull();
  });
});

describe('filaImpresion', () => {
  it('nunca envía importe ni tarifa (R17)', () => {
    const f = filaImpresion({ ...base, forma: 'a_cuenta' });
    expect(f).toEqual({ fecha: '2027-04-15', usuario_id: undefined, copias: 10, tipo_impresion: 'blanco_negro', a_cuenta: true, sin_cargo: false });
    expect('importe' in f || 'precio_unitario' in f || 'tarifa_id' in f).toBe(false);
  });
  it('sin cargo lleva motivo y no va a cuenta', () => {
    const f = filaImpresion({ ...base, forma: 'sin_cargo', motivo_sin_cargo: ' acto ' });
    expect(f).toMatchObject({ sin_cargo: true, a_cuenta: false, motivo_sin_cargo: 'acto' });
  });
});

describe('validarImpresion', () => {
  it('pide persona, copias enteras y fecha del año', () => {
    expect(validarImpresion(base, null, ctx())).toMatch(/persona/);
    expect(validarImpresion({ ...base, copias: '0' }, docente, ctx())).toMatch(/copias/);
    expect(validarImpresion({ ...base, copias: '2.5' }, docente, ctx())).toMatch(/copias/);
    expect(validarImpresion({ ...base, fecha: '2028-01-05' }, docente, ctx())).toMatch(/fuera/);
  });
  it('R20: sin cargo exige motivo y no necesita tarifa', () => {
    expect(validarImpresion({ ...base, forma: 'sin_cargo' }, docente, ctx({ tarifas: [] }))).toMatch(/motivo/);
    expect(validarImpresion({ ...base, forma: 'sin_cargo', motivo_sin_cargo: 'acto' }, docente, ctx({ tarifas: [] }))).toBeNull();
  });
  it('R18: la comunidad no va a cuenta', () => {
    expect(validarImpresion({ ...base, forma: 'a_cuenta' }, padre, ctx())).toMatch(/Solo los docentes/);
  });
  it('sin tarifa avisa ir a Configuración', () => {
    expect(validarImpresion({ ...base, tipo_impresion: 'color' }, docente, ctx())).toMatch(/Configuración/);
  });
  it('R19: tope de deuda (null = sin límite, 0 = sin cuenta corriente)', () => {
    const saldos = [{ usuario_id: 'd1', saldo: '700' }];
    expect(validarImpresion({ ...base, forma: 'a_cuenta' }, docente, ctx({ saldos, tope: null }))).toBeNull();
    expect(validarImpresion({ ...base, forma: 'a_cuenta' }, docente, ctx({ saldos, tope: '1000' }))).toMatch(/tope/);
    expect(validarImpresion({ ...base, forma: 'a_cuenta' }, docente, ctx({ saldos, tope: '1200' }))).toBeNull();
    expect(validarImpresion({ ...base, forma: 'a_cuenta' }, docente, ctx({ tope: 0 }))).toMatch(/tope/);
    expect(validarImpresion(base, docente, ctx({ saldos, tope: 0 }))).toBeNull();
  });
});

describe('pagos y anulaciones', () => {
  it('saldoDe devuelve 0 si no hay movimientos', () => {
    expect(saldoDe([{ usuario_id: 'd1', saldo: '150.50' }], 'd1')).toBe(150.5);
    expect(saldoDe([], 'x')).toBe(0);
  });
  it('validarPago', () => {
    expect(validarPago({ usuario_id: '', importe: '10' }, 100)).toMatch(/persona/);
    expect(validarPago({ usuario_id: 'd1', importe: '0' }, 100)).toMatch(/mayor/);
    expect(validarPago({ usuario_id: 'd1', importe: '150' }, 100)).toMatch(/supera/);
    expect(validarPago({ usuario_id: 'd1', importe: '100' }, 100)).toBeNull();
  });
  it('validarMotivo', () => {
    expect(validarMotivo('  ')).toMatch(/motivo/);
    expect(validarMotivo('error de carga')).toBeNull();
  });
});

describe('resumenAnio', () => {
  it('separa en el momento, a cuenta, sin cargo y pagos; ignora anuladas', () => {
    const imp = [
      { copias: 10, importe: '500', a_cuenta: false, sin_cargo: false, anulada: false },
      { copias: 4, importe: '200', a_cuenta: true, sin_cargo: false, anulada: false },
      { copias: 3, importe: '0', a_cuenta: false, sin_cargo: true, anulada: false },
      { copias: 99, importe: '9900', a_cuenta: true, sin_cargo: false, anulada: true },
    ];
    const pag = [{ importe: '150', anulado: false }, { importe: '999', anulado: true }];
    expect(resumenAnio(imp, pag)).toEqual({ copias: 17, enElMomento: 500, aCuenta: 200, sinCargo: 3, pagos: 150 });
  });
});
