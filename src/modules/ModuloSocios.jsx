import React, { useCallback, useEffect, useState } from 'react';
import { Download, Info, UserPlus, BadgeCheck } from 'lucide-react';
import { Input } from '../components/ui';
import { hoyIso } from '../lib/fechas';
import { cancelarInvitacion, listarInvitaciones } from '../services/superadmin';
import { MENSAJE_SOCIO, asignarSocio, descargarTexto, listarSocios, quitarSocio, textoReporteSocios } from '../services/digitales';

const ROL = { socio: 'Socio/a', estudiante: 'Estudiante', admin: 'Admin' };
const fecha = (ts) => (ts ? new Date(ts).toLocaleDateString('es-AR') : '—');

// Socios con acceso a los contenidos digitales (spec 008 R24b, R24c). Los emails son datos personales
// (Ley 25.326): se leen de la base solo para el admin y el .txt se arma en el navegador, sin copia.
export function ModuloSocios({ bibliotecaId, slug, toastSuccess, toastError, confirmAction }) {
  const [socios, setSocios] = useState([]);
  const [invitados, setInvitados] = useState([]);
  const [email, setEmail] = useState('');
  const [desde, setDesde] = useState('');

  const cargar = useCallback(async () => {
    try {
      const [ss, inv] = await Promise.all([listarSocios(bibliotecaId), listarInvitaciones()]);
      setSocios(ss);
      setInvitados(inv.filter((i) => i.biblioteca_id === bibliotecaId && i.rol === 'socio'));
    } catch (err) {
      toastError(`No se cargaron los socios: ${err.message}`);
    }
  }, [bibliotecaId, toastError]);
  useEffect(() => { cargar(); }, [cargar]);

  const alta = async (e) => {
    e.preventDefault();
    try {
      const resultado = await asignarSocio(bibliotecaId, email);
      toastSuccess(MENSAJE_SOCIO[resultado] || 'Listo.');
      setEmail('');
      cargar();
    } catch (err) {
      toastError(err.message);
    }
  };

  const cancelar = async (i) => {
    const ok = await confirmAction({ title: 'Cancelar invitación', text: `${i.email} no será socio/a al entrar.`, confirmText: 'Sí, cancelar' });
    if (!ok) return;
    try {
      await cancelarInvitacion(i.id);
      toastSuccess('Invitación cancelada.');
      cargar();
    } catch (err) {
      toastError(err.message);
    }
  };

  const baja = async (s) => {
    const ok = await confirmAction({
      title: 'Dar de baja socio',
      text: `${s.email} deja de poder abrir los contenidos digitales. Acordate de quitarle el acceso en Drive (aparece en el reporte de cambios).`,
      confirmText: 'Dar de baja',
    });
    if (!ok) return;
    try {
      await quitarSocio(bibliotecaId, s.email);
      toastSuccess('Socio dado de baja.');
      cargar();
    } catch (err) {
      toastError(err.message);
    }
  };

  const reporte = async (conFecha) => {
    if (conFecha && !desde) return toastError('Elegí la fecha desde la que querés los cambios.');
    try {
      const filas = conFecha ? await listarSocios(bibliotecaId, desde) : socios;
      if (!filas.length) return toastError(conFecha ? 'No hubo altas ni bajas desde esa fecha.' : 'No hay socios activos.');
      const nombre = conFecha ? `socios-${slug}-cambios-desde-${desde}.txt` : `socios-${slug}-${hoyIso()}.txt`;
      descargarTexto(nombre, textoReporteSocios(filas, conFecha ? desde : null));
    } catch (err) {
      toastError(err.message);
    }
  };

  return (
    <section className="space-y-6">
      <h2 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
        <BadgeCheck className="w-8 h-8 text-primario-600" />Socios (contenidos digitales)
      </h2>

      <form onSubmit={alta} className="bg-white rounded-2xl shadow-xl p-6 space-y-3 border-l-8 border-primario-500">
        <div className="flex flex-wrap gap-2">
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email de Google del socio" className="flex-1 min-w-[16rem]" />
          <button type="submit" className="inline-flex items-center gap-1 px-4 py-3 rounded-xl bg-primario-600 hover:bg-primario-700 text-white font-semibold">
            <UserPlus className="w-4 h-4" /> Dar de alta
          </button>
        </div>
        <p className="text-xs text-gray-500">Si la persona nunca entró a la app, queda invitada: será socia apenas inicie sesión con Google.</p>
      </form>

      <div className="bg-white rounded-2xl shadow-xl p-6 space-y-3 border-l-8 border-secundario-500">
        <h3 className="text-xl font-bold text-gray-800">Reporte para Google Drive (.txt)</h3>
        <div className="flex gap-2 text-sm text-gray-700 bg-secundario-50 rounded-lg px-3 py-2">
          <Info className="w-4 h-4 mt-0.5 shrink-0" />
          <p>
            Pegá los emails en <strong>Compartir</strong> de la carpeta de contenidos. Más simple: creá un <strong>Grupo de Google</strong>,
            compartí la carpeta con el grupo una sola vez y después solo actualizá sus miembros con este reporte.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => reporte(false)} className="inline-flex items-center gap-1 px-4 py-3 rounded-xl bg-secundario-600 hover:bg-secundario-700 text-white font-semibold">
            <Download className="w-4 h-4" /> Todos los activos ({socios.length})
          </button>
          <span className="text-gray-500">o</span>
          <Input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} aria-label="Cambios desde" />
          <button type="button" onClick={() => reporte(true)} className="inline-flex items-center gap-1 px-4 py-3 rounded-xl bg-secundario-100 hover:bg-secundario-200 text-secundario-900 font-semibold">
            <Download className="w-4 h-4" /> Altas y bajas desde esa fecha
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-primario-700 text-white">
            <tr>{['Email', 'Rol', 'Alta', 'Acciones'].map((h) => <th key={h} className="px-4 py-3 text-left">{h}</th>)}</tr>
          </thead>
          <tbody>
            {socios.map((s) => (
              <tr key={s.email} className="border-b">
                <td className="px-4 py-2">{s.email}</td>
                <td className="px-4 py-2">{ROL[s.rol] || s.rol}</td>
                <td className="px-4 py-2">{fecha(s.alta_en)}</td>
                <td className="px-4 py-2">
                  {s.rol === 'socio' ? (
                    <button type="button" onClick={() => baja(s)} className="px-2 py-1 rounded bg-red-100 hover:bg-red-200 text-red-700 text-xs font-semibold">Dar de baja</button>
                  ) : <span className="text-xs text-gray-500">Acceso por su rol</span>}
                </td>
              </tr>
            ))}
            {invitados.map((i) => (
              <tr key={i.id} className="border-b bg-gray-50 text-gray-600">
                <td className="px-4 py-2">{i.email}</td>
                <td className="px-4 py-2">Invitación pendiente</td>
                <td className="px-4 py-2">{fecha(i.creada_en)}</td>
                <td className="px-4 py-2">
                  <button type="button" onClick={() => cancelar(i)} className="px-2 py-1 rounded bg-red-100 hover:bg-red-200 text-red-700 text-xs font-semibold">Cancelar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
