import React, { useState } from 'react';
import { Clock, Trash2, UserPlus } from 'lucide-react';

// Admins y estudiantes de una biblioteca (spec 006 R9). Se asignan por email; si la persona
// todavía no entró nunca, queda como invitación pendiente y el rol se aplica en su primer login (spec 010).
export function MiembrosBiblioteca({ miembros, invitaciones = [], onAsignar, onQuitar, onCancelar }) {
  const [email, setEmail] = useState('');
  const [rol, setRol] = useState('admin');

  const enviar = async (e) => {
    e.preventDefault();
    if (await onAsignar(email.trim(), rol)) setEmail('');
  };

  return (
    <div className="space-y-2">
      {miembros.length === 0 && invitaciones.length === 0 && <p className="text-sm text-gray-500">Sin admins asignados.</p>}
      <ul className="space-y-1">
        {miembros.map((m) => (
          <li key={m.membresia_id} className="flex items-center justify-between gap-2 text-sm bg-primario-50 rounded-lg px-3 py-1.5">
            <span className="truncate">{m.email} <span className="text-gray-500">· {m.rol}</span></span>
            <button onClick={() => onQuitar(m)} title={`Quitar a ${m.email}`} className="text-red-600 hover:text-red-800">
              <Trash2 className="w-4 h-4" />
            </button>
          </li>
        ))}
        {invitaciones.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-2 text-sm bg-gray-50 border border-dashed border-gray-300 rounded-lg px-3 py-1.5">
            <span className="truncate flex items-center gap-1">
              <Clock className="w-4 h-4 text-gray-400 shrink-0" />
              {i.email} <span className="text-gray-500">· {i.rol} · invitación pendiente</span>
            </span>
            <button onClick={() => onCancelar(i)} title={`Cancelar la invitación de ${i.email}`} className="text-red-600 hover:text-red-800">
              <Trash2 className="w-4 h-4" />
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={enviar} className="flex flex-wrap gap-2">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="email@gmail.com"
          aria-label="Email de la persona"
          className="flex-1 min-w-[180px] px-3 py-1.5 border-2 border-gray-300 rounded-lg text-sm"
        />
        <select value={rol} onChange={(e) => setRol(e.target.value)} aria-label="Rol" className="px-2 py-1.5 border-2 border-gray-300 rounded-lg text-sm">
          <option value="admin">admin</option>
          <option value="estudiante">estudiante</option>
        </select>
        <button className="flex items-center gap-1 bg-primario-600 hover:bg-primario-700 text-white text-sm font-semibold px-3 py-1.5 rounded-lg">
          <UserPlus className="w-4 h-4" /> Asignar
        </button>
      </form>
    </div>
  );
}
