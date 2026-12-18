import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';

export function ActionButtons({ onEdit, onDelete, extraAction }) {
  return (
    <div className="flex gap-2 flex-wrap">
      {extraAction}
      <button onClick={onEdit} className="p-2 rounded-lg bg-primario-100 hover:bg-primario-200 text-primario-800" title="Editar">
        <Pencil className="w-4 h-4" />
      </button>
      <button onClick={onDelete} className="p-2 rounded-lg bg-red-100 hover:bg-red-200 text-red-700" title="Eliminar">
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
}
