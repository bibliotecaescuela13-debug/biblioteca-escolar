import React from 'react';

export function ConfirmModal({ state, onResolve }) {
  if (!state) return null;
  return (
    <div className="fixed inset-0 bg-black/40 z-[100] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border-t-8 border-amber-500 p-6">
        <h3 className="text-xl font-bold text-amber-900">{state.title}</h3>
        <p className="text-gray-700 mt-2">{state.text}</p>
        <div className="flex justify-end gap-2 mt-6">
          <button onClick={() => onResolve(false)} className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold">
            {state.cancelText}
          </button>
          <button onClick={() => onResolve(true)} className="px-4 py-2 rounded-lg bg-gradient-to-r from-amber-600 to-orange-600 text-white font-semibold">
            {state.confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
