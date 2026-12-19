import React from 'react';
import { EstadisticasAnio } from '../components/dashboard/EstadisticasAnio';
import { BookOpen, Library, Printer, Sparkles, Users, Video } from 'lucide-react';

export function Dashboard({ bibliotecaId, toastError, usuarios, prestamos, serviciosImpresion, serviciosVideo, actividadesLectura, libros }) {
  const prestamosActivos = prestamos.filter((p) => p.estado === 'activo').length;
  const stats = [
    { icon: Users, label: 'Usuarios', value: usuarios.length, color: 'from-cyan-500 to-cyan-700' },
    { icon: BookOpen, label: 'Préstamos Activos', value: prestamosActivos, color: 'from-blue-500 to-blue-700' },
    { icon: Printer, label: 'Impresiones', value: serviciosImpresion.length, color: 'from-purple-500 to-purple-700' },
    { icon: Video, label: 'Video', value: serviciosVideo.length, color: 'from-secundario-500 to-secundario-700' },
    { icon: Sparkles, label: 'Lectura', value: actividadesLectura.length, color: 'from-green-500 to-green-700' },
    { icon: Library, label: 'Libros', value: libros.length, color: 'from-primario-500 to-acento-600' },
  ];

  return (
    <div className="space-y-8">
    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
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
    <EstadisticasAnio bibliotecaId={bibliotecaId} toastError={toastError} />
    </div>
  );
}
