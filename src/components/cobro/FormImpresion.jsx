import React, { useState } from 'react';
import { FORMAS, TIPOS_IMPRESION, estimarImporte, pesos, saldoDe, validarImpresion } from '../../services/impresiones';
import { boton, campo } from '../configuracion/Seccion';
import { hoyIso } from '../../lib/fechas';

// Un pago anulado o una impresión anulada después de pagar pueden dejar saldo a favor.
export const textoSaldo = (saldo) => (saldo < 0 ? `Saldo a favor: ${pesos(-saldo)}` : `Debe: ${pesos(saldo)}`);

const vacio = () => ({ fecha: hoyIso(), usuario_id: '', copias: '1', tipo_impresion: 'blanco_negro', forma: 'en_el_momento', motivo_sin_cargo: '' });

// Alta rápida de una impresión: el importe que se ve es una estimación; lo fija la base.
export function FormImpresion({ datos, onGuardar, toastError }) {
  const [form, setForm] = useState(vacio);
  const [enviando, setEnviando] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const usuario = datos.usuarios.find((u) => u.id === form.usuario_id);
  const esDocente = usuario?.tipo === 'docente';
  const { importe } = estimarImporte(form, usuario, datos.tarifas);
  const formas = Object.entries(FORMAS).filter(([k]) => k !== 'a_cuenta' || !usuario || esDocente);

  const elegirPersona = (e) => {
    const u = datos.usuarios.find((x) => x.id === e.target.value);
    setForm((f) => ({ ...f, usuario_id: e.target.value, forma: f.forma === 'a_cuenta' && u?.tipo !== 'docente' ? 'en_el_momento' : f.forma }));
  };

  const enviar = async (e) => {
    e.preventDefault();
    const error = validarImpresion(form, usuario, datos);
    if (error) return toastError(error);
    setEnviando(true);
    try {
      if (await onGuardar(form)) setForm((f) => ({ ...vacio(), fecha: f.fecha }));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={enviar} className="bg-white rounded-xl shadow p-4 space-y-3">
      <h3 className="font-bold text-primario-900">Nueva impresión</h3>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <label className="text-sm lg:col-span-2">Persona
          <select className={`${campo} w-full`} value={form.usuario_id} onChange={elegirPersona}>
            <option value="">— Elegir —</option>
            {datos.usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombre} ({u.tipo})</option>)}
          </select>
        </label>
        <label className="text-sm">Fecha
          <input type="date" className={`${campo} w-full`} value={form.fecha} onChange={set('fecha')} />
        </label>
        <label className="text-sm">Copias
          <input type="number" min="1" step="1" className={`${campo} w-full`} value={form.copias} onChange={set('copias')} />
        </label>
        <label className="text-sm">Tipo
          <select className={`${campo} w-full`} value={form.tipo_impresion} onChange={set('tipo_impresion')}>
            {Object.entries(TIPOS_IMPRESION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="text-sm">Forma de pago
          <select className={`${campo} w-full`} value={form.forma} onChange={set('forma')}>
            {formas.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        {form.forma === 'sin_cargo' && (
          <label className="text-sm lg:col-span-2">Motivo sin cargo
            <input className={`${campo} w-full`} value={form.motivo_sin_cargo} onChange={set('motivo_sin_cargo')} placeholder="Ej.: material para acto escolar" />
          </label>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-700">
          {importe == null
            ? <span className="text-red-700">Sin tarifa vigente: cargala en Configuración o registrala sin cargo.</span>
            : <>Importe estimado: <strong>{pesos(importe)}</strong></>}
          {esDocente && <span className="ml-3 text-gray-500">{textoSaldo(saldoDe(datos.saldos, usuario.id))}</span>}
        </p>
        <button type="submit" disabled={enviando} className={boton}>Registrar impresión</button>
      </div>
    </form>
  );
}
