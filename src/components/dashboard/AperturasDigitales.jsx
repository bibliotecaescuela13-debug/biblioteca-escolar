import React, { useEffect, useState } from 'react';
import { MonitorPlay } from 'lucide-react';
import { cargarRecursosAdmin, etiquetaFormato } from '../../services/digitales';
import { rankingAperturas } from '../../services/vencidos';

// Aperturas de recursos digitales (spec 008 R27, spec 009 R5): contador anónimo, sin datos de quién abrió.
export function AperturasDigitales({ bibliotecaId }) {
  const [recursos, setRecursos] = useState(null);
  useEffect(() => {
    let vigente = true;
    cargarRecursosAdmin(bibliotecaId).then((r) => vigente && setRecursos(r)).catch(() => vigente && setRecursos([]));
    return () => { vigente = false; };
  }, [bibliotecaId]);

  if (!recursos?.length) return null; // sin recursos digitales, el panel no aporta nada
  const { total, top, sinAbrir } = rankingAperturas(recursos);
  return (
    <section className="bg-white rounded-2xl shadow-xl p-6 space-y-3 border-l-8 border-primario-500">
      <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
        <MonitorPlay className="w-6 h-6 text-primario-600" /> Contenidos digitales: {total} aperturas
      </h2>
      <p className="text-sm text-gray-500">Total histórico de los {recursos.length} recursos. {sinAbrir > 0 && `${sinAbrir} activos todavía no se abrieron.`}</p>
      {top.length > 0 && (
        <ol className="space-y-1 text-sm">
          {top.map((r) => {
            const ancho = Math.max(4, Math.round((r.aperturas / top[0].aperturas) * 100));
            return (
              <li key={r.id} className="grid grid-cols-[1fr_auto] gap-2 items-center">
                <span className="relative">
                  <span className="absolute inset-y-0 left-0 bg-primario-100 rounded" style={{ width: `${ancho}%` }} aria-hidden />
                  <span className="relative px-2">{r.obras?.titulo} · {etiquetaFormato(r.formato)}</span>
                </span>
                <span className="font-semibold tabular-nums">{r.aperturas}</span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
