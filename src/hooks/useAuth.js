import { useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

// Si el login con Google falla, Supabase vuelve con ?error_description=… en la URL (query o hash).
// Lo devuelve legible (o null) para avisarlo en vez de que parezca un simple F5.
export function errorDeLogin(href) {
  const url = new URL(href);
  const desc = url.searchParams.get('error_description')
    || new URLSearchParams(url.hash.replace(/^#/, '')).get('error_description');
  if (!desc) return null;
  return desc === 'Database error saving new user'
    ? 'No se pudo crear tu cuenta (error de la base de datos al registrar el usuario). Avisale al administrador.'
    : `No se pudo iniciar sesión: ${desc}`;
}

// Sesión de Google y membresías desde la base de datos (spec 006). La UI solo oculta; RLS protege.
// membresias: [{ biblioteca_id, slug, nombre, rol }] — rol ∈ superadmin (biblioteca_id null), admin, estudiante.
export function useAuth({ onError }) {
  const [authLoading, setAuthLoading] = useState(true);
  const [session, setSession] = useState(null);
  const [membresias, setMembresias] = useState([]);
  const sessionRequestRef = useRef(0);

  const handleSession = async (currentSession) => {
    const requestId = ++sessionRequestRef.current;
    setSession(currentSession);

    if (!currentSession?.user) {
      setMembresias([]);
      return;
    }

    const { data, error } = await supabase.rpc('mis_membresias');
    // Si llegó otra sesión mientras esperábamos, esta respuesta quedó vieja.
    if (requestId !== sessionRequestRef.current) return;

    if (error) {
      onError(`No se pudieron obtener los permisos: ${error.message}`);
      setMembresias([]);
      return;
    }

    setMembresias(data || []);
  };

  useEffect(() => {
    const errorLogin = errorDeLogin(window.location.href);
    if (errorLogin) {
      onError(errorLogin);
      window.history.replaceState(null, '', window.location.pathname);
    }
    if (!isSupabaseConfigured) {
      setAuthLoading(false);
      return;
    }

    const initializeAuth = async () => {
      const { data } = await supabase.auth.getSession();
      await handleSession(data.session);
      setAuthLoading(false);
    };

    initializeAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      // supabase-js recomienda no llamar a otras APIs de Supabase dentro de este
      // callback (puede bloquearse): se difiere la consulta del rol.
      setTimeout(async () => {
        await handleSession(nextSession);
        setAuthLoading(false);
      }, 0);
    });

    return () => subscription.unsubscribe();
  }, []);

  return { authLoading, session, membresias };
}
