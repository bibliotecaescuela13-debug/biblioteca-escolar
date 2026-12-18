import React from 'react';
import { AlertTriangle } from 'lucide-react';

export function WarningBanner({ text }) {
  return (
    <div className="bg-primario-100 border border-primario-300 text-primario-900 rounded-xl px-4 py-3 font-medium flex items-start gap-2">
      <AlertTriangle className="w-5 h-5 mt-0.5" />
      <span>{text}</span>
    </div>
  );
}
