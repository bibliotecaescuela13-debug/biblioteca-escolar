import React, { useState } from 'react';
import { Input, Select, SubmitButton } from '../ui';
import { TEMAS } from '../../services/biblioteca';
import { prepararBiblioteca } from '../../services/superadmin';

export const BIBLIOTECA_VACIA = { slug: '', nombre: '', escuela: '', direccion: '', localidad: '', departamento: '', logo_url: '', tema: 'calido', activa: true };

const ETIQUETA_TEMA = { calido: 'Cálido', bosque: 'Bosque', oceano: 'Océano', uva: 'Uva' };

// Muestra la paleta real del tema: las variables CSS cambian con data-tema en cualquier elemento.
function VistaPreviaTema({ tema }) {
  return (
    <div data-tema={tema} className="flex items-center gap-2" aria-label={`Vista previa del tema ${ETIQUETA_TEMA[tema]}`}>
      {['bg-primario-500', 'bg-secundario-500', 'bg-acento-500'].map((c) => (
        <span key={c} className={`w-8 h-8 rounded-full shadow ${c}`} />
      ))}
      <span className="h-8 px-3 rounded-lg bg-gradient-to-r from-primario-800 via-secundario-800 to-acento-800 text-white text-xs font-bold flex items-center">
        Encabezado
      </span>
    </div>
  );
}

// Alta y edición de una biblioteca (spec 006 R2). `inicial` con id = edición.
export function FormBiblioteca({ inicial, onGuardar, onCancelar, toastError }) {
  const [form, setForm] = useState({ ...BIBLIOTECA_VACIA, ...inicial });
  const set = (campo) => (e) => setForm({ ...form, [campo]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const enviar = (e) => {
    e.preventDefault();
    const { fila, error } = prepararBiblioteca(form);
    if (error) return toastError(error);
    onGuardar(inicial?.id || null, fila);
  };

  return (
    <form onSubmit={enviar} className="bg-white rounded-2xl shadow-xl p-6 space-y-4 border-l-8 border-primario-500">
      <h3 className="text-xl font-bold text-gray-800">{inicial?.id ? `Editar ${inicial.nombre}` : 'Nueva biblioteca'}</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input placeholder="Nombre *" value={form.nombre} onChange={set('nombre')} required />
        <Input placeholder="Dirección web (slug) *, ej. escuela-20" value={form.slug} onChange={set('slug')} required />
        <Input placeholder="Escuela" value={form.escuela || ''} onChange={set('escuela')} />
        <Input placeholder="Dirección postal" value={form.direccion || ''} onChange={set('direccion')} />
        <Input placeholder="Localidad (agrupa en el portal), ej. General Ramírez" value={form.localidad || ''} onChange={set('localidad')} />
        <Input placeholder="Departamento (opcional), ej. Diamante" value={form.departamento || ''} onChange={set('departamento')} />
        <Input placeholder="URL del logo (https://…)" value={form.logo_url || ''} onChange={set('logo_url')} />
        <Select value={form.tema} onChange={set('tema')} options={TEMAS.map((t) => [t, `Tema ${ETIQUETA_TEMA[t]}`])} />
        <VistaPreviaTema tema={form.tema} />
        <label className="flex items-center gap-2 font-semibold text-gray-700">
          <input type="checkbox" checked={form.activa} onChange={set('activa')} className="w-5 h-5" />
          Activa (visible al público y con escritura habilitada)
        </label>
      </div>
      {form.slug && <p className="text-sm text-gray-600">Quedará en <code>/b/{form.slug.trim().toLowerCase()}</code></p>}
      <div className="flex gap-3">
        <div className="flex-1"><SubmitButton>Guardar biblioteca</SubmitButton></div>
        <button type="button" onClick={onCancelar} className="px-6 rounded-xl border-2 border-gray-300 font-semibold text-gray-700">
          Cancelar
        </button>
      </div>
    </form>
  );
}
