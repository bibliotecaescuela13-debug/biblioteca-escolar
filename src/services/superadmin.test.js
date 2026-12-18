import { describe, expect, it, vi } from 'vitest';
vi.mock('../lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: false }));
import { prepararBiblioteca } from './superadmin';

const base = { slug: 'Escuela-20 ', nombre: ' Biblio ', escuela: '', direccion: '', localidad: '', logo_url: '', tema: 'uva', activa: true };

describe('prepararBiblioteca', () => {
  it('limpia espacios, pasa vacíos a null y el slug a minúsculas', () => {
    const { fila } = prepararBiblioteca(base);
    expect(fila).toMatchObject({ slug: 'escuela-20', nombre: 'Biblio', escuela: null, logo_url: null, tema: 'uva', activa: true });
  });
  it('rechaza slug inválido, nombre vacío, tema fuera de lista y logo no http', () => {
    expect(prepararBiblioteca({ ...base, slug: 'a b' }).error).toMatch(/slug/);
    expect(prepararBiblioteca({ ...base, nombre: '  ' }).error).toMatch(/nombre/);
    expect(prepararBiblioteca({ ...base, tema: 'rojo' }).error).toMatch(/tema/);
    expect(prepararBiblioteca({ ...base, logo_url: 'javascript:alert(1)' }).error).toMatch(/logo/);
  });
});
