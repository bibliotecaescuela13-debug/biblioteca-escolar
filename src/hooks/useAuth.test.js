import { describe, expect, it } from 'vitest';
import { errorDeLogin } from './useAuth';

describe('errorDeLogin', () => {
  it('lee el error de la query o del hash', () => {
    const base = 'https://x.app/b/test?error=server_error&error_description=Database+error+saving+new+user#error=server_error';
    expect(errorDeLogin(base)).toMatch(/No se pudo crear tu cuenta/);
    expect(errorDeLogin('https://x.app/b/test#error_description=Signups+not+allowed')).toBe('No se pudo iniciar sesión: Signups not allowed');
  });
  it('sin error devuelve null', () => {
    expect(errorDeLogin('https://x.app/b/test')).toBeNull();
  });
});
