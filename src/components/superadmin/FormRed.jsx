import React, { useEffect, useState } from 'react';
import { Globe } from 'lucide-react';
import { Campo, Input } from '../ui';
import { cargarRed, guardarRed } from '../../services/red';

// Textos del portal de la red (spec 013 R4). Solo el super admin puede guardarlos (RLS).
export function FormRed({ toastSuccess, toastError }) {
  const [form, setForm] = useState(null);
  const [abierto, setAbierto] = useState(false);
  useEffect(() => { cargarRed().then(setForm).catch(() => {}); }, []);
  if (!form) return null;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const guardar = async (e) => {
    e.preventDefault();
    if (!form.nombre?.trim()) return toastError('El nombre de la red es obligatorio.');
    try {
      await guardarRed({ nombre: form.nombre.trim(), presentacion: form.presentacion?.trim() || null, contacto: form.contacto?.trim() || null });
      toastSuccess('Portal de la red actualizado.');
      setAbierto(false);
    } catch (err) {
      toastError(err.message);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow p-5 border-l-8 border-secundario-500">
      <button type="button" onClick={() => setAbierto((v) => !v)} className="w-full flex items-center justify-between text-left">
        <span className="font-bold text-gray-800 flex items-center gap-2"><Globe className="w-5 h-5" /> Portal de la red</span>
        <span className="text-sm text-gray-600 truncate ml-2">{form.nombre}</span>
      </button>
      {abierto && (
        <form onSubmit={guardar} className="mt-4 space-y-3">
          <Campo etiqueta="Nombre de la red *" ayuda="Título del portal y de la pestaña del navegador.">
            <Input value={form.nombre || ''} onChange={set('nombre')} required />
          </Campo>
          <Campo etiqueta="Presentación" ayuda="Una o dos frases debajo del título.">
            <Input as="textarea" value={form.presentacion || ''} onChange={set('presentacion')} />
          </Campo>
          <Campo etiqueta="Contacto" ayuda="Aparece al pie. Ej.: Coordinación: biblioteca.red@… · Tel. …">
            <Input value={form.contacto || ''} onChange={set('contacto')} />
          </Campo>
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-primario-600 hover:bg-primario-700 text-white font-semibold">Guardar</button>
        </form>
      )}
    </div>
  );
}
