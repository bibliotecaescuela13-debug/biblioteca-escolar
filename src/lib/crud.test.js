import { describe, it, expect, vi } from 'vitest';
import { ejecutarAccion } from './crud';

const avisos = () => ({ toastSuccess: vi.fn(), toastError: vi.fn(), onReload: vi.fn() });

describe('ejecutarAccion (núcleo de useCrud)', () => {
  it('éxito: avisa y recarga', async () => {
    const a = avisos();
    expect(await ejecutarAccion(async () => {}, 'Listo.', a)).toBe(true);
    expect(a.toastSuccess).toHaveBeenCalledWith('Listo.');
    expect(a.onReload).toHaveBeenCalledOnce();
    expect(a.toastError).not.toHaveBeenCalled();
  });
  it('error: muestra el mensaje de la base y NO recarga', async () => {
    const a = avisos();
    expect(await ejecutarAccion(async () => { throw { message: 'violates row-level security' }; }, 'Listo.', a)).toBe(false);
    expect(a.toastError).toHaveBeenCalledWith('violates row-level security');
    expect(a.onReload).not.toHaveBeenCalled();
    expect(a.toastSuccess).not.toHaveBeenCalled();
  });
});
