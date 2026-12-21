import React, { useEffect, useState } from 'react';
import { BarChart3, BookOpen, CalendarDays, Library, LogIn, LogOut, Settings, Users, UserCheck, BadgeCheck, Wallet } from 'lucide-react';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { ConfirmModal, ToastViewport } from './components/ui';
import { LoadingScreen, WarningBanner, AccessDenied, Footer } from './components/layout';
import { cargarCatalogo, cargarTablas, TABLAS_ADMIN, TABLAS_AFECTADAS } from './services/tablas';
import { useAuth } from './hooks/useAuth';
import { useFeedback } from './hooks/useFeedback';
import { useBiblioteca } from './hooks/useBiblioteca';
import { recordarMiBiblioteca } from './services/red';
import { ubicacionCompleta } from './services/biblioteca';
import { permisosEn } from './lib/permisos';
import { rutaBiblioteca } from './lib/rutas';
import { PaginaNoEncontrada } from './pages/PaginaNoEncontrada';
import { ModuloOPAC, Dashboard, ModuloCatalogacion, ModuloPrestamos, ModuloUsuarios, ModuloConfiguracion, ModuloGrupos, ModuloAgenda, ModuloCobro, ModuloSocios } from './modules';

// Una biblioteca concreta (/b/:slug): catálogo público y, para sus admins, el panel (spec 006).
export default function AppBiblioteca({ slug, navegar, onInicio }) {
  const [activeModule, setActiveModule] = useState('opac');
  const [loading, setLoading] = useState(true);

  const [libros, setLibros] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [prestamos, setPrestamos] = useState([]);

  const { toasts, confirmState, toastSuccess, toastError, confirmAction, resolveConfirm } = useFeedback();
  const { authLoading, session, membresias } = useAuth({ onError: toastError });
  const { biblioteca, estado } = useBiblioteca(slug);
  // Spec 013 R2: el portal ofrece "Ir a mi biblioteca" con la última visitada.
  useEffect(() => { if (biblioteca?.slug) recordarMiBiblioteca(biblioteca.slug); }, [biblioteca?.slug]);
  const bibliotecaId = biblioteca?.id ?? null;
  const { esAdmin: isAdmin, esEstudiante: isStudent, esSuperadmin, otrasQueAdministra, accesoDigital } = permisosEn(membresias, bibliotecaId);

  useEffect(() => {
    if (estado === 'lista' || estado === 'sin_conexion') loadPublicData();
  }, [estado]);

  useEffect(() => {
    if (isAdmin && bibliotecaId) loadAdminData();
  }, [isAdmin, bibliotecaId]);

  // El admin entra directo a Préstamos (lo primero que se busca con un lector esperando),
  // salvo que venga del portal con una búsqueda (?buscar=) para el catálogo.
  const [abrioPanel, setAbrioPanel] = useState(false);
  useEffect(() => {
    if (!isAdmin || abrioPanel) return;
    setAbrioPanel(true);
    const conBusqueda = new URLSearchParams(window.location.search).has('buscar');
    if (!conBusqueda) setActiveModule((actual) => (actual === 'opac' ? 'prestamos' : actual));
  }, [isAdmin, abrioPanel]);

  const loadPublicData = async () => {
    // Sin id (modo degradado o respaldo sin conexión) no hay catálogo que filtrar.
    if (!isSupabaseConfigured || !bibliotecaId) {
      setLoading(false);
      return;
    }

    try {
      setLibros(await cargarCatalogo(bibliotecaId));
    } catch (error) {
      toastError(`Error cargando catálogo: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const SETTERS = {
    usuarios: setUsuarios,
    prestamos: setPrestamos,
    libros: setLibros,
  };

  // Recarga solo las tablas indicadas (spec 004 R4); sin argumentos, todo el panel.
  const loadAdminData = async (tablas = TABLAS_ADMIN) => {
    try {
      const datos = await cargarTablas(tablas, bibliotecaId);
      Object.entries(datos).forEach(([tabla, filas]) => SETTERS[tabla](filas));
    } catch (error) {
      toastError(`Error cargando panel admin: ${error.message}`);
    }
  };

  const recargar = (modulo) => () => loadAdminData(TABLAS_AFECTADAS[modulo]);


  const loginWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.href },
    });

    if (error) toastError(error.message);
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setActiveModule('opac');
    toastSuccess('Sesión cerrada correctamente.');
  };

  const adminNavItems = [
    { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
    // Préstamos va al lado del Dashboard y en rojo: es lo primero que se busca con un lector esperando.
    { id: 'prestamos', label: 'Préstamos', icon: BookOpen },
    { id: 'usuarios', label: 'Usuarios', icon: Users },
    { id: 'socios', label: 'Socios', icon: BadgeCheck },
    { id: 'cobro', label: 'Impresión y cobro', icon: Wallet },
    { id: 'catalogacion', label: 'Catalogación', icon: Library },
    { id: 'agenda', label: 'Agenda', icon: CalendarDays },
    { id: 'grupos', label: 'Grupos', icon: UserCheck },
    { id: 'configuracion', label: 'Configuración', icon: Settings },
  ];

  if (estado === 'no_encontrada') return <PaginaNoEncontrada onInicio={onInicio} />;
  if (!biblioteca || loading || authLoading) return <LoadingScreen nombre={biblioteca?.nombre || 'Biblioteca'} />;

  return (
    <div className="min-h-screen bg-gradient-to-br from-primario-50 via-secundario-50 to-acento-50 flex flex-col">
      <header className="bg-gradient-to-r from-primario-800 via-secundario-800 to-acento-800 text-white shadow-2xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {biblioteca.logo_url ? (
              <img src={biblioteca.logo_url} alt={`Logo de ${biblioteca.nombre}`} className="w-12 h-12 rounded-xl object-contain bg-white p-1 shadow-lg" />
            ) : (
              <div className="bg-primario-100 p-2.5 rounded-xl rotate-3 shadow-lg">
                <BookOpen className="w-7 h-7 text-primario-900" />
              </div>
            )}
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{biblioteca.nombre}</h1>
              {biblioteca.escuela && <p className="text-primario-100 text-sm sm:text-base font-semibold">{biblioteca.escuela}</p>}
              {ubicacionCompleta(biblioteca) && <p className="text-primario-200 text-xs sm:text-sm">{ubicacionCompleta(biblioteca)}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {otrasQueAdministra.length > 0 && (
              <select
                aria-label="Cambiar de biblioteca"
                value=""
                onChange={(e) => e.target.value && navegar(rutaBiblioteca(e.target.value))}
                className="text-sm bg-white/10 text-white px-2 py-2 rounded-lg font-semibold"
              >
                <option value="" className="text-gray-800">Otras bibliotecas…</option>
                {otrasQueAdministra.map((m) => (
                  <option key={m.biblioteca_id} value={m.slug} className="text-gray-800">{m.nombre}</option>
                ))}
              </select>
            )}
            {esSuperadmin && (
              <button onClick={() => navegar('/superadmin')} className="text-sm bg-white/10 hover:bg-white/20 px-3 py-2 rounded-lg font-semibold transition-all">
                Super admin
              </button>
            )}
            <button
              onClick={() => setActiveModule('opac')}
              className="text-sm bg-white/10 hover:bg-white/20 px-3 py-2 rounded-lg font-semibold transition-all"
            >
              Catálogo OPAC
            </button>

            {!session && (
              <button
                onClick={loginWithGoogle}
                className="text-sm bg-white/10 hover:bg-white/20 px-3 py-2 rounded-lg font-semibold transition-all flex items-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                Acceso Bibliotecario
              </button>
            )}

            {session?.user?.email && (
              <span className="text-xs text-primario-100 max-w-[180px] truncate" title={session.user.email}>
                Conectado como {session.user.email}
              </span>
            )}
            {session && (
              <button
                onClick={logout}
                className="text-sm bg-red-600 hover:bg-red-700 px-3 py-2 rounded-lg font-semibold transition-all flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                Cerrar sesión
              </button>
            )}
          </div>
        </div>
      </header>

      {!isSupabaseConfigured && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 w-full">
          <WarningBanner text="Configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env para habilitar autenticación y persistencia." />
        </div>
      )}

      {session && !isAdmin && accesoDigital && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 w-full">
          <div className="bg-primario-50 border border-primario-200 text-primario-900 rounded-xl px-4 py-3 text-sm">
            Tu cuenta tiene acceso a los contenidos digitales de {biblioteca.nombre}: en el catálogo, usá el botón <strong>Abrir</strong>.
          </div>
        </div>
      )}
      {session && !isAdmin && !accesoDigital && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 w-full">
          <AccessDenied onLogout={logout} nombreBiblioteca={biblioteca.nombre} />
        </div>
      )}

      {isAdmin && (
        <nav className="bg-white shadow-lg border-b-4 border-primario-400 sticky top-[96px] z-40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="flex gap-1 py-2 overflow-x-auto">
              {adminNavItems.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setActiveModule(id)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-lg transition-all font-semibold whitespace-nowrap ${
                    id === 'prestamos'
                      ? activeModule === id
                        ? 'bg-red-600 text-white shadow-lg ring-2 ring-red-300 transform scale-105'
                        : 'bg-red-50 text-red-700 border-2 border-red-500 hover:bg-red-100'
                      : activeModule === id
                        ? 'bg-gradient-to-r from-primario-500 to-secundario-500 text-white shadow-lg transform scale-105'
                        : 'text-gray-600 hover:bg-primario-100 hover:text-primario-900'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </nav>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6 w-full flex-1">
        {activeModule === 'opac' && (
          <ModuloOPAC libros={libros} biblioteca={biblioteca} accesoDigital={accesoDigital} conSesion={Boolean(session)} onLogin={loginWithGoogle} toastError={toastError} />
        )}

        {isAdmin && activeModule === 'dashboard' && (
          <Dashboard
            bibliotecaId={bibliotecaId}
            nombreBiblioteca={biblioteca.nombre}
            toastSuccess={toastSuccess}
            toastError={toastError}
            usuarios={usuarios}
            prestamos={prestamos}
            libros={libros}
          />
        )}

        {isAdmin && activeModule === 'catalogacion' && (
          <ModuloCatalogacion
            bibliotecaId={bibliotecaId}
            nombreBiblioteca={biblioteca.nombre}
            libros={libros}
            onReload={recargar('libros')}
            toastSuccess={toastSuccess}
            toastError={toastError}
            confirmAction={confirmAction}
          />
        )}

        {isAdmin && activeModule === 'usuarios' && (
          <ModuloUsuarios
            bibliotecaId={bibliotecaId}
            usuarios={usuarios}
            onReload={recargar('usuarios')}
            toastSuccess={toastSuccess}
            toastError={toastError}
            confirmAction={confirmAction}
          />
        )}

        {isAdmin && activeModule === 'socios' && (
          <ModuloSocios bibliotecaId={bibliotecaId} slug={biblioteca.slug} toastSuccess={toastSuccess} toastError={toastError} confirmAction={confirmAction} />
        )}
        {isAdmin && activeModule === 'prestamos' && (
          <ModuloPrestamos
            bibliotecaId={bibliotecaId}
            libros={libros}
            usuarios={usuarios}
            prestamos={prestamos}
            onReload={recargar('prestamos')}
            toastSuccess={toastSuccess}
            toastError={toastError}
            confirmAction={confirmAction}
          />
        )}

        {isAdmin && activeModule === 'cobro' && (
          <ModuloCobro bibliotecaId={bibliotecaId} toastSuccess={toastSuccess} toastError={toastError} />
        )}

        {isAdmin && activeModule === 'agenda' && (
          <ModuloAgenda bibliotecaId={bibliotecaId} toastSuccess={toastSuccess} toastError={toastError} />
        )}

        {isAdmin && activeModule === 'grupos' && (
          <ModuloGrupos bibliotecaId={bibliotecaId} toastSuccess={toastSuccess} toastError={toastError} confirmAction={confirmAction} />
        )}

        {isAdmin && activeModule === 'configuracion' && (
          <ModuloConfiguracion bibliotecaId={bibliotecaId} toastSuccess={toastSuccess} toastError={toastError} confirmAction={confirmAction} />
        )}

        {isStudent && !isAdmin && (
          <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-primario-400 text-primario-900">
            Próximamente: vista de estudiante con préstamos y deudas personales para {biblioteca.nombre}.
          </div>
        )}
      </main>

      <Footer biblioteca={biblioteca} />
      <ConfirmModal state={confirmState} onResolve={resolveConfirm} />
      <ToastViewport toasts={toasts} />
    </div>
  );
}
