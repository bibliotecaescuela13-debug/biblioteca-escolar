import React from 'react';

export function SubmitButton({ children }) {
  return <button className="w-full bg-gradient-to-r from-primario-600 to-secundario-700 text-white font-bold py-3 rounded-xl">{children}</button>;
}
