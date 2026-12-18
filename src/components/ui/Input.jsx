import React from 'react';

export function Input({ as = 'input', className = '', ...props }) {
  const styles = `px-4 py-3 border-2 border-gray-300 rounded-xl focus:ring-2 focus:ring-primario-200 focus:border-primario-500 transition-all ${className}`;
  if (as === 'textarea') return <textarea {...props} rows={3} className={styles} />;
  return <input {...props} className={styles} />;
}
