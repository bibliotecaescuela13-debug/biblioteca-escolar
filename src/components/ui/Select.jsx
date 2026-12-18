import React from 'react';

export function Select({ options, className = '', ...props }) {
  return (
    <select {...props} className={`px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-primario-200 focus:border-primario-500 transition-all ${className}`}>
      {options.map(([value, label]) => <option key={String(value)} value={value}>{label}</option>)}
    </select>
  );
}
