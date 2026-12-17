import { useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

// Sesión de Google y rol desde la base de datos (spec 003). La UI solo oculta; RLS protege.
export function useAuth({ onError }) {
  const [authLoading, setAuthLoading] = useState(true);
  const [session, setSession] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isStudent, setIsStudent] = useState(false);
  const sessionRequestRef = useRef(0);

  const handleSession = async (currentSession) => {
    const requestId = ++sessionRequestRef.current;
    setSession(currentSession);

    if (!currentSession?.user) {
      setIsAdmin(false);
      setIsStudent(false);
      return;
    }

    const { data: rol, error } = await supabase.rpc('mi_rol');
    // Si llegó otra sesión mientras esperábamos, esta respuesta quedó vieja.
    if (requestId !== sessionRequestRef.current) return;

    if (error) {
      onError(`No se pudo obtener el rol: ${error.message}`);
      setIsAdmin(false);
      setIsStudent(false);
      return;
    }

    setIsAdmin(rol === 'admin');
    setIsStudent(rol === 'estudiante');
  };

  useEffect(() => {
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

  return { authLoading, session, isAdmin, isStudent };
}
