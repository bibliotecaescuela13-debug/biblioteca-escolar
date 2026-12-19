import { describe, expect, it, vi } from 'vitest';
vi.mock('../lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: false }));
import { esIsbn, normalizarIsbn } from './obras';

describe('normalizarIsbn', () => {
  it('quita guiones y espacios y pasa la x a mayúscula', () => {
    expect(normalizarIsbn('978-950-07-1234-5')).toBe('9789500712345');
    expect(normalizarIsbn('0-306-40615-x')).toBe('030640615X');
    expect(normalizarIsbn('  ')).toBeNull();
  });
});

describe('esIsbn', () => {
  it('reconoce ISBN-10 e ISBN-13 con o sin guiones', () => {
    expect(esIsbn('978-950-07-1234-5')).toBe(true);
    expect(esIsbn('030640615X')).toBe(true);
  });
  it('no confunde títulos con ISBN', () => {
    expect(esIsbn('El Principito')).toBe(false);
    expect(esIsbn('1984')).toBe(false);
    expect(esIsbn('Harry Potter 2')).toBe(false);
  });
});
