import React, { useState } from 'react';
import { MEDIOS, pesos, validarPago } from '../../services/impresiones';
import { boton, campo } from '../configuracion/Seccion';
import { hoyIso } from '../../lib/fechas';

// Registro de un pago a cuenta corriente para una persona con saldo.
export function FormPago({ persona, onGuardar, onCerrar, toastError }) {
  const [form, setForm] = useState({ usuario_id: persona.usuario_id, fecha: hoyIso(), importe: String(Number(persona.saldo)), medio: 'efectivo' });
  const [enviando, setEnviando] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const enviar = async (e) => {
    e.preventDefault();
    const error = validarPago(form, Number(persona.saldo));
    if (error) return toastError(error);
    setEnviando(true);
    try {
      await onGuardar(form);
    } finally {
      setEnviando(false);
    }
  };
  return (
    <form onSubmit={enviar} className="bg-primario-50 rounded-lg p-3 flex flex-wrap items-end gap-2">
      <p className="text-sm w-full">Pago de <strong>{persona.nombre}</strong> (debe {pesos(persona.saldo)})</p>
      <label className="text-xs">Importe
        <input type="number" min="0.01" step="0.01" className={`${campo} w-28 block`} value={form.importe} onChange={set('importe')} />
      </label>
      <label className="text-xs">Medio
        <select className={`${campo} block`} value={form.medio} onChange={set('medio')}>
          {Object.entries(MEDIOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label className="text-xs">Fecha
        <input type="date" className={`${campo} block`} value={form.fecha} onChange={set('fecha')} />
      </label>
      <button type="submit" disabled={enviando} className={boton}>Registrar pago</button>
      <button type="button" onClick={onCerrar} className="text-sm text-gray-600 px-2 py-2">Cerrar</button>
    </form>
  );
}
