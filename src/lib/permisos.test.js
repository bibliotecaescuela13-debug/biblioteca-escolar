import { describe, expect, it } from 'vitest';
import { permisosEn } from './permisos';

const A = 'a', B = 'b';
const m = (biblioteca_id, rol, slug = biblioteca_id) => ({ biblioteca_id, rol, slug, nombre: slug });

describe('permisosEn (spec 006 R8, R13)', () => {
  it('admin de A es admin en A y no en B', () => {
    expect(permisosEn([m(A, 'admin')], A).esAdmin).toBe(true);
    expect(permisosEn([m(A, 'admin')], B).esAdmin).toBe(false);
  });

  it('el super admin no es admin de una biblioteca por serlo (R10)', () => {
    const p = permisosEn([m(null, 'superadmin')], A);
    expect(p.esSuperadmin).toBe(true);
    expect(p.esAdmin).toBe(false);
  });

  it('lista las otras bibliotecas que administra para el selector', () => {
    const p = permisosEn([m(A, 'admin'), m(B, 'admin'), m('c', 'estudiante')], A);
    expect(p.otrasQueAdministra.map((x) => x.slug)).toEqual([B]);
  });

  it('sin membresías no tiene permisos', () => {
    expect(permisosEn([], A)).toMatchObject({ esAdmin: false, esEstudiante: false, esSuperadmin: false });
  });

  it('socio: acceso digital solo en su biblioteca, sin panel de admin (spec 008)', () => {
    expect(permisosEn([m(A, 'socio')], A)).toMatchObject({ esSocio: true, accesoDigital: true, esAdmin: false });
    expect(permisosEn([m(A, 'socio')], B).accesoDigital).toBe(false);
    expect(permisosEn([m(A, 'admin')], A).accesoDigital).toBe(true);
    expect(permisosEn([m(null, 'superadmin')], A).accesoDigital).toBe(false);
  });
});
