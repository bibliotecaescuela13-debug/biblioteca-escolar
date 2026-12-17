import React from 'react';

export function SubmitButton({ children }) {
  return <button className="w-full bg-gradient-to-r from-amber-600 to-orange-700 text-white font-bold py-3 rounded-xl">{children}</button>;
}
