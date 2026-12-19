import React, { useMemo, useState } from 'react';
import { AlertTriangle, Copy, Download } from 'lucide-react';
import { exportToCSV } from '../../lib/exportUtils';
import { hoyIso } from '../../lib/fechas';
import { agruparPorCurso, filasVencidos, textoRecordatorio, vencidosDe } from '../../services/vencidos';

// Préstamos vencidos agrupados por curso, con recordatorio para copiar y CSV (spec 009 R1–R4).
export function PrestamosVencidos({ prestamos, usuarios, nombreBiblioteca, toastSuccess, toastError }) {
  const hoy = hoyIso();
  const vencidos = useMemo(() => vencidosDe(prestamos, usuarios, hoy), [prestamos, usuarios, hoy]);
  const grupos = useMemo(() => agruparPorCurso(vencidos), [vencidos]);
  const [abierto, setAbierto] = useState(null);

  const copiar = async (grupo) => {
    try {
      await navigator.clipboard.writeText(textoRecordatorio(grupo, nombreBiblioteca, hoy));
      toastSuccess(`Recordatorio de ${grupo.curso} copiado: pegalo en el mensaje al docente.`);
    } catch {
      toastError('No se pudo copiar. Probá desde un navegador con permiso para el portapapeles.');
    }
  };

  if (!vencidos.length) {
    return <section className="bg-white rounded-2xl shadow-xl p-6 border-l-8 border-green-500 text-green-700 font-semibold">Sin préstamos vencidos. ¡Todos los libros están en fecha!</section>;
  }

  return (
    <section className="bg-white rounded-2xl shadow-xl p-6 space-y-4 border-l-8 border-red-500">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <AlertTriangle className="w-6 h-6 text-red-600" /> Préstamos vencidos: {vencidos.length}
        </h2>
        <button type="button" onClick={() => exportToCSV(filasVencidos(vencidos), `vencidos-${hoy}`)} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-sm font-semibold">
          <Download className="w-4 h-4" /> Exportar CSV
        </button>
      </div>
      <div className="space-y-2">
        {grupos.map((g) => (
          <div key={g.curso} className="border rounded-xl">
            <div className="flex flex-wrap items-center gap-2 px-4 py-2">
              <button type="button" onClick={() => setAbierto(abierto === g.curso ? null : g.curso)} aria-expanded={abierto === g.curso} className="flex-1 text-left font-semibold text-gray-800">
                {g.curso} <span className="text-red-600">({g.items.length})</span> <span className="text-xs text-gray-500">· hasta {g.items[0].dias} días de atraso</span>
              </button>
              <button type="button" onClick={() => copiar(g)} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-primario-100 hover:bg-primario-200 text-primario-900 text-xs font-semibold">
                <Copy className="w-3.5 h-3.5" /> Copiar recordatorio
              </button>
            </div>
            {abierto === g.curso && (
              <table className="w-full text-sm border-t">
                <tbody>
                  {g.items.map((v) => (
                    <tr key={v.id} className="border-b last:border-0">
                      <td className="px-4 py-1.5">{v.usuario_nombre}</td>
                      <td className="px-4 py-1.5">{v.libro_titulo}</td>
                      <td className="px-4 py-1.5 text-red-700 whitespace-nowrap">{v.dias} días</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
