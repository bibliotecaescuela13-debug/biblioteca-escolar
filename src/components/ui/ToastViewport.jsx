import React from 'react';

export function ToastViewport({ toasts }) {
  return (
    <div className="fixed top-4 right-4 z-[110] space-y-2 w-[min(360px,calc(100vw-2rem))]">
      {toasts.map((t) => (
        <div key={t.id} className={`rounded-xl shadow-xl border px-4 py-3 text-sm font-medium ${t.type === 'success' ? 'bg-primario-50 border-primario-300 text-primario-900' : 'bg-secundario-50 border-secundario-300 text-secundario-900'}`}>
          {t.message}
        </div>
      ))}
    </div>
  );
}
