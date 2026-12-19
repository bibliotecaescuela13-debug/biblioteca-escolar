import React from 'react';
import { AlertTriangle, BookOpen, Library, Users } from 'lucide-react';
import { hoyIso } from '../lib/fechas';
import { vencidosDe } from '../services/vencidos';
import { PrestamosVencidos } from '../components/dashboard/PrestamosVencidos';
import { AperturasDigitales } from '../components/dashboard/AperturasDigitales';
import { Archivo2026 } from '../components/dashboard/Archivo2026';
import { EstadisticasAnio } from '../components/dashboard/EstadisticasAnio';

export function Dashboard({ bibliotecaId, nombreBiblioteca, toastSuccess, toastError, usuarios, prestamos, libros }) {
  const prestamosActivos = prestamos.filter((p) => p.estado === 'activo').length;
  const stats = [
    { icon: Users, label: 'Usuarios', value: usuarios.length, color: 'from-cyan-500 to-cyan-700' },
    { icon: BookOpen, label: 'Préstamos Activos', value: prestamosActivos, color: 'from-blue-500 to-blue-700' },
    { icon: AlertTriangle, label: 'Vencidos', value: vencidosDe(prestamos, usuarios, hoyIso()).length, color: 'from-red-500 to-red-700' },
    { icon: Library, label: 'Libros', value: libros.length, color: 'from-primario-500 to-acento-600' },
  ];

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div key={s.label} className={`bg-gradient-to-br ${s.color} rounded-xl shadow-lg p-5 text-white`}>
            <div className="flex justify-between items-start">
              <div>
                <p className="text-white/80 text-sm font-semibold uppercase tracking-wide mb-1">{s.label}</p>
                <p className="text-3xl font-bold">{s.value}</p>
              </div>
              <div className="bg-white/20 p-2.5 rounded-lg">
                <s.icon className="w-6 h-6" />
              </div>
            </div>
          </div>
        ))}
      </section>
      <PrestamosVencidos prestamos={prestamos} usuarios={usuarios} nombreBiblioteca={nombreBiblioteca} toastSuccess={toastSuccess} toastError={toastError} />
      <AperturasDigitales bibliotecaId={bibliotecaId} />
      <EstadisticasAnio bibliotecaId={bibliotecaId} toastError={toastError} />
      <Archivo2026 bibliotecaId={bibliotecaId} toastError={toastError} />
    </div>
  );
}
