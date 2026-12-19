import React, { useState } from 'react';
import { validarMotivo } from '../../services/impresiones';
import { campo } from '../configuracion/Seccion';

// Botón "Anular" que pide el motivo en línea (R20b: nada se borra, todo se anula con motivo).
export function Anular({ onAnular, toastError }) {
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)} className="text-xs font-semibold text-red-700 hover:underline">
        Anular
      </button>
    );
  }
  const confirmar = async (e) => {
    e.preventDefault();
    const error = validarMotivo(motivo);
    if (error) return toastError(error);
    setEnviando(true);
    try {
      await onAnular(motivo);
    } finally {
      setEnviando(false);
    }
  };
  return (
    <form onSubmit={confirmar} className="flex flex-wrap items-center gap-1">
      <input autoFocus className={`${campo} py-1 text-xs w-40`} placeholder="Motivo de la anulación" aria-label="Motivo de la anulación"
        value={motivo} onChange={(e) => setMotivo(e.target.value)} />
      <button type="submit" disabled={enviando} className="text-xs font-semibold bg-red-600 text-white px-2 py-1 rounded disabled:opacity-50">Confirmar</button>
      <button type="button" onClick={() => { setAbierto(false); setMotivo(''); }} className="text-xs text-gray-600 px-1">Volver</button>
    </form>
  );
}
