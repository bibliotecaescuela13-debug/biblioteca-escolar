import React from 'react';
import { AlertTriangle } from 'lucide-react';

export function WarningBanner({ text }) {
  return (
    <div className="bg-amber-100 border border-amber-300 text-amber-900 rounded-xl px-4 py-3 font-medium flex items-start gap-2">
      <AlertTriangle className="w-5 h-5 mt-0.5" />
      <span>{text}</span>
    </div>
  );
}
