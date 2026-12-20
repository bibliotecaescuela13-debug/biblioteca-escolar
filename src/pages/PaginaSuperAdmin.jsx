import React, { useEffect, useState } from 'react';
import { Crown, LogIn, Pencil, Plus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { rutaBiblioteca } from '../lib/rutas';
import { useAuth } from '../hooks/useAuth';
import { useFeedback } from '../hooks/useFeedback';
import { ConfirmModal, ToastViewport } from '../components/ui';
import { LoadingScreen } from '../components/layout';
import { FormBiblioteca, BIBLIOTECA_VACIA } from '../components/superadmin/FormBiblioteca';
import { MiembrosBiblioteca } from '../components/superadmin/MiembrosBiblioteca';
import { FormRed } from '../components/superadmin/FormRed';
import {
  asignarMiembro, cancelarInvitacion, guardarBiblioteca, listarInvitaciones, listarEstadisticas, listarMiembros, listarTodasLasBibliotecas, quitarMiembro,
} from '../services/superadmin';

// Panel del super admin (spec 006 R14): ABM de bibliotecas, sus admins y totales.
// Solo cantidades: no muestra datos personales de ninguna biblioteca (R10).
export function PaginaSuperAdmin({ navegar }) {
  const { toasts, confirmState, toastSuccess, toastError, confirmAction, resolveConfirm } = useFeedback();
  const { authLoading, session, membresias } = useAuth({ onError: toastError });
  const esSuperadmin = membresias.some((m) => m.rol === 'superadmin');

  const [bibliotecas, setBibliotecas] = useState([]);
  const [totales, setTotales] = useState({});
  const [miembros, setMiembros] = useState([]);
  const [invitaciones, setInvitaciones] = useState([]);
  const [editando, setEditando] = useState(null); // null | {} (nueva) | fila

  const cargar = async () => {
    try {
      const [bs, est, ms, inv] = await Promise.all([
        listarTodasLasBibliotecas(), listarEstadisticas(), listarMiembros(), listarInvitaciones(),
      ]);
      setInvitaciones(inv);
      setBibliotecas(bs);
      setTotales(Object.fromEntries(est.map((e) => [e.biblioteca_id, e])));
      setMiembros(ms);
    } catch (e) {
      toastError(`Error cargando el panel: ${e.message}`);
    }
  };

  useEffect(() => {
    document.documentElement.dataset.tema = 'calido';
    document.title = 'Super admin · Bibliotecas';
  }, []);

  useEffect(() => {
    if (esSuperadmin) cargar();
  }, [esSuperadmin]);

  const guardar = async (id, fila) => {
    try {
      await guardarBiblioteca(id, fila);
      toastSuccess(id ? 'Biblioteca actualizada.' : 'Biblioteca creada.');
      setEditando(null);
      await cargar();
    } catch (e) {
      toastError(e.code === '23505' ? 'Ya existe una biblioteca con esa dirección (slug).' : e.message);
    }
  };

  const asignar = (bibliotecaId) => async (email, rol) => {
    try {
      const asignado = await asignarMiembro(email, bibliotecaId, rol);
      toastSuccess(asignado
        ? `${email} ahora es ${rol}.`
        : `Invitación guardada: ${email} será ${rol} apenas entre con Google por primera vez.`);
      await cargar();
      return true;
    } catch (e) {
      toastError(e.message);
      return false;
    }
  };

  const cancelar = async (inv) => {
    const ok = await confirmAction({ title: 'Cancelar invitación', text: `${inv.email} ya no recibirá el rol ${inv.rol} al entrar.`, confirmText: 'Sí, cancelar' });
    if (!ok) return;
    try {
      await cancelarInvitacion(inv.id);
      toastSuccess('Invitación cancelada.');
      await cargar();
    } catch (e) {
      toastError(e.message);
    }
  };

  const quitar = async (m) => {
    const ok = await confirmAction({ title: 'Quitar acceso', text: `${m.email} dejará de ser ${m.rol} de esta biblioteca.`, confirmText: 'Sí, quitar' });
    if (!ok) return;
    try {
      await quitarMiembro(m.membresia_id);
      toastSuccess('Acceso quitado.');
      await cargar();
    } catch (e) {
      toastError(e.message);
    }
  };

  const login = () =>
    supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.href } });

  const ir = (destino) => (e) => {
    e.preventDefault();
    navegar(destino);
  };

  if (authLoading) return <LoadingScreen nombre="Super admin" />;

  let contenido;
  if (!session) {
    contenido = (
      <button onClick={login} className="flex items-center gap-2 bg-primario-600 text-white font-semibold px-4 py-2 rounded-lg">
        <LogIn className="w-4 h-4" /> Iniciar sesión con Google
      </button>
    );
  } else if (!esSuperadmin) {
    contenido = (
      <div className="bg-white rounded-xl shadow p-6 border-l-8 border-red-500 space-y-3">
        <p className="text-red-700 font-semibold">La cuenta {session.user?.email} no es super admin.</p>
        <button onClick={() => supabase.auth.signOut()} className="bg-red-600 hover:bg-red-700 text-white text-sm font-semibold px-4 py-2 rounded-lg">
          Cerrar sesión y entrar con otra cuenta
        </button>
      </div>
    );
  } else {
    contenido = (
      <>
        <FormRed toastSuccess={toastSuccess} toastError={toastError} />
        {editando ? (
          <FormBiblioteca inicial={editando} onGuardar={guardar} onCancelar={() => setEditando(null)} toastError={toastError} />
        ) : (
          <button onClick={() => setEditando({ ...BIBLIOTECA_VACIA })} className="flex items-center gap-2 bg-gradient-to-r from-primario-600 to-secundario-600 text-white font-bold px-4 py-2 rounded-xl shadow">
            <Plus className="w-5 h-5" /> Nueva biblioteca
          </button>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {bibliotecas.map((b) => {
            const t = totales[b.id] || {};
            return (
              <article key={b.id} className={`bg-white rounded-2xl shadow-lg p-5 space-y-3 border-l-8 ${b.activa ? 'border-green-500' : 'border-gray-300'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-gray-800">{b.nombre}</h2>
                    <a href={rutaBiblioteca(b.slug)} onClick={ir(rutaBiblioteca(b.slug))} className="text-sm text-primario-700 underline">/b/{b.slug}</a>
                    <span className={`ml-2 text-xs font-bold px-2 py-0.5 rounded-full ${b.activa ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700'}`}>
                      {b.activa ? 'Activa' : 'Inactiva'}
                    </span>
                  </div>
                  <button onClick={() => setEditando(b)} title={`Editar ${b.nombre}`} className="text-primario-700 hover:text-primario-900">
                    <Pencil className="w-5 h-5" />
                  </button>
                </div>
                <dl className="grid grid-cols-4 gap-2 text-center">
                  {[['Libros', t.libros], ['Usuarios', t.usuarios], ['Préstamos', t.prestamos_activos], ['Vencidos', t.prestamos_vencidos]].map(([k, v]) => (
                    <div key={k} className={`rounded-lg p-2 ${k === 'Vencidos' && v > 0 ? 'bg-red-50 text-red-800' : 'bg-primario-50 text-primario-900'}`}>
                      <dt className="text-xs">{k}</dt>
                      <dd className="text-xl font-bold">{v ?? '–'}</dd>
                    </div>
                  ))}
                </dl>
                <MiembrosBiblioteca
                  miembros={miembros.filter((m) => m.biblioteca_id === b.id)}
                  invitaciones={invitaciones.filter((i) => i.biblioteca_id === b.id)}
                  onAsignar={asignar(b.id)}
                  onQuitar={quitar}
                  onCancelar={cancelar}
                />
              </article>
            );
          })}
        </div>
      </>
    );
  }

  return (
    <div className="min-h-screen bg-primario-50 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
            <Crown className="w-8 h-8 text-primario-600" /> Super admin
          </h1>
          <a href="/" onClick={ir('/')} className="text-primario-700 font-semibold underline">Ver bibliotecas públicas</a>
        </header>
        {contenido}
      </div>
      <ConfirmModal state={confirmState} onResolve={resolveConfirm} />
      <ToastViewport toasts={toasts} />
    </div>
  );
}
