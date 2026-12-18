import React from 'react';
import { Plus, X } from 'lucide-react';

export function ModuleHeader({ title, icon: Icon, color, showForm, setShowForm, onOpen }) {
  const map = {
    amber: 'from-primario-600 to-secundario-700 hover:from-primario-700 hover:to-secundario-800',
    blue: 'from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800',
    green: 'from-green-600 to-green-700 hover:from-green-700 hover:to-green-800',
    orange: 'from-secundario-600 to-secundario-700 hover:from-secundario-700 hover:to-secundario-800',
    purple: 'from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800',
  };

  return (
    <div className="flex items-center justify-between">
      <h2 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
        <Icon className="w-8 h-8" />
        {title}
      </h2>
      <button
        onClick={() => {
          const next = !showForm;
          setShowForm(next);
          if (next && onOpen) onOpen();
        }}
        className={`flex items-center gap-2 bg-gradient-to-r ${map[color]} text-white font-bold py-3 px-6 rounded-xl transition-all shadow-lg`}
      >
        {showForm ? <X className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
        {showForm ? 'Cancelar' : 'Registrar'}
      </button>
    </div>
  );
}
