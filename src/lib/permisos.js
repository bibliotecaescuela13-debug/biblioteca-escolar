// Qué puede hacer la persona en una biblioteca, según sus membresías (spec 006 R8, R13).
// Solo decide qué se MUESTRA: la autorización real la hace el RLS en la base.
export function permisosEn(membresias, bibliotecaId) {
  const propias = membresias.filter((m) => m.biblioteca_id && m.biblioteca_id === bibliotecaId);
  return {
    esAdmin: propias.some((m) => m.rol === 'admin'),
    esEstudiante: propias.some((m) => m.rol === 'estudiante'),
    esSocio: propias.some((m) => m.rol === 'socio'),
    // Puede abrir los recursos digitales (spec 008 R24); la base lo vuelve a verificar en abrir_recurso().
    accesoDigital: propias.some((m) => ['admin', 'estudiante', 'socio'].includes(m.rol)),
    esSuperadmin: membresias.some((m) => m.rol === 'superadmin'),
    // Otras bibliotecas que administra, para el selector del encabezado.
    otrasQueAdministra: membresias.filter(
      (m) => m.rol === 'admin' && m.biblioteca_id && m.biblioteca_id !== bibliotecaId,
    ),
  };
}
