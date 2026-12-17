import React, { useEffect, useState } from 'react';
import { BarChart3, BookOpen, Library, LogIn, LogOut, Printer, Sparkles, Users, Video } from 'lucide-react';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { ConfirmModal, ToastViewport } from './components/ui';
import { LoadingScreen, WarningBanner, AccessDenied, Footer } from './components/layout';
import { cargarTablas, TABLAS_ADMIN, TABLAS_AFECTADAS } from './services/tablas';
import { useAuth } from './hooks/useAuth';
import { useFeedback } from './hooks/useFeedback';
import { ModuloOPAC, Dashboard, ModuloCatalogacion, ModuloPrestamos, ModuloUsuarios, ModuloImpresion, ModuloVideo, ModuloLectura } from './modules';

export default function App() {
  const [activeModule, setActiveModule] = useState('opac');
  const [loading, setLoading] = useState(true);

  const [libros, setLibros] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [prestamos, setPrestamos] = useState([]);
  const [serviciosImpresion, setServiciosImpresion] = useState([]);
  const [serviciosVideo, setServiciosVideo] = useState([]);
  const [actividadesLectura, setActividadesLectura] = useState([]);

  const { toasts, confirmState, toastSuccess, toastError, confirmAction, resolveConfirm } = useFeedback();
  const { authLoading, session, isAdmin, isStudent } = useAuth({ onError: toastError });

  useEffect(() => {
    loadPublicData();
  }, []);

  useEffect(() => {
    if (isAdmin) {
      loadAdminData();
    }
  }, [isAdmin]);

  const loadPublicData = async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.from('libros').select('*').order('titulo');
      if (error) throw error;
      setLibros(data || []);
    } catch (error) {
      toastError(`Error cargando catálogo: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const SETTERS = {
    usuarios: setUsuarios,
    prestamos: setPrestamos,
    servicios_impresion: setServiciosImpresion,
    servicios_video: setServiciosVideo,
    actividades_lectura: setActividadesLectura,
    libros: setLibros,
  };

  // Recarga solo las tablas indicadas (spec 004 R4); sin argumentos, todo el panel.
  const loadAdminData = async (tablas = TABLAS_ADMIN) => {
    try {
      const datos = await cargarTablas(tablas);
      Object.entries(datos).forEach(([tabla, filas]) => SETTERS[tabla](filas));
    } catch (error) {
      toastError(`Error cargando panel admin: ${error.message}`);
    }
  };

  const recargar = (modulo) => () => loadAdminData(TABLAS_AFECTADAS[modulo]);


  const loginWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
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
    { id: 'usuarios', label: 'Usuarios', icon: Users },
    { id: 'prestamos', label: 'Préstamos', icon: BookOpen },
    { id: 'impresion', label: 'Impresión', icon: Printer },
    { id: 'video', label: 'Sala Video', icon: Video },
    { id: 'lectura', label: 'Lectura', icon: Sparkles },
    { id: 'catalogacion', label: 'Catalogación', icon: Library },
  ];

  if (loading || authLoading) return <LoadingScreen />;

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-red-50 flex flex-col">
      <header className="bg-gradient-to-r from-amber-800 via-orange-800 to-red-800 text-white shadow-2xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="bg-amber-100 p-2.5 rounded-xl rotate-3 shadow-lg">
              <BookOpen className="w-7 h-7 text-amber-900" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Biblioteca Mariano Moreno</h1>
              <p className="text-amber-100 text-sm sm:text-base font-semibold">Escuela N° 13 "Blanco Encalada"</p>
              <p className="text-amber-200 text-xs sm:text-sm">Eva Perón 651, General Ramírez, Entre Ríos</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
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

      {session && !isAdmin && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 w-full">
          <AccessDenied onLogout={logout} />
        </div>
      )}

      {isAdmin && (
        <nav className="bg-white shadow-lg border-b-4 border-amber-400 sticky top-[96px] z-40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="flex gap-1 py-2 overflow-x-auto">
              {adminNavItems.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setActiveModule(id)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-lg transition-all font-semibold whitespace-nowrap ${
                    activeModule === id
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg transform scale-105'
                      : 'text-gray-600 hover:bg-amber-100 hover:text-amber-900'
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
        {activeModule === 'opac' && <ModuloOPAC libros={libros} />}

        {isAdmin && activeModule === 'dashboard' && (
          <Dashboard
            usuarios={usuarios}
            prestamos={prestamos}
            serviciosImpresion={serviciosImpresion}
            serviciosVideo={serviciosVideo}
            actividadesLectura={actividadesLectura}
            libros={libros}
          />
        )}

        {isAdmin && activeModule === 'catalogacion' && (
          <ModuloCatalogacion
            libros={libros}
            onReload={recargar('libros')}
            toastSuccess={toastSuccess}
            toastError={toastError}
            confirmAction={confirmAction}
          />
        )}

        {isAdmin && activeModule === 'usuarios' && (
          <ModuloUsuarios
            usuarios={usuarios}
            onReload={recargar('usuarios')}
            toastSuccess={toastSuccess}
            toastError={toastError}
            confirmAction={confirmAction}
          />
        )}

        {isAdmin && activeModule === 'prestamos' && (
          <ModuloPrestamos
            libros={libros}
            usuarios={usuarios}
            prestamos={prestamos}
            onReload={recargar('prestamos')}
            toastSuccess={toastSuccess}
            toastError={toastError}
            confirmAction={confirmAction}
          />
        )}

        {isAdmin && activeModule === 'impresion' && (
          <ModuloImpresion
            usuarios={usuarios}
            servicios={serviciosImpresion}
            onReload={recargar('servicios_impresion')}
            toastSuccess={toastSuccess}
            toastError={toastError}
            confirmAction={confirmAction}
          />
        )}

        {isAdmin && activeModule === 'video' && (
          <ModuloVideo
            usuarios={usuarios}
            servicios={serviciosVideo}
            onReload={recargar('servicios_video')}
            toastSuccess={toastSuccess}
            toastError={toastError}
            confirmAction={confirmAction}
          />
        )}

        {isAdmin && activeModule === 'lectura' && (
          <ModuloLectura
            actividades={actividadesLectura}
            onReload={recargar('actividades_lectura')}
            toastSuccess={toastSuccess}
            toastError={toastError}
            confirmAction={confirmAction}
          />
        )}

        {isStudent && !isAdmin && (
          <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-amber-400 text-amber-900">
            Próximamente: vista de estudiante con préstamos y deudas personales para la Biblioteca Mariano Moreno.
          </div>
        )}
      </main>

      <Footer />
      <ConfirmModal state={confirmState} onResolve={resolveConfirm} />
      <ToastViewport toasts={toasts} />
    </div>
  );
}
