import React, { useState } from 'react';
import { Library, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { conBiblioteca } from '../services/tablas';
import { ActionButtons, ModuleHeader, SimpleTable, FormGrid, Input, SubmitButton } from '../components/ui';
import { useEditFormScroll } from '../hooks/useEditFormScroll';
import { fetchBookCandidates } from '../services/bookLookup';

export function ModuloCatalogacion({ bibliotecaId, libros, onReload, toastSuccess, toastError, confirmAction }) {
  const empty = { titulo: '', autor: '', isbn: '', categoria: '', ubicacion: '', cantidad_total: '1', portada_url: '' };
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [formData, setFormData] = useState(empty);
  const [lookupTerm, setLookupTerm] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResults, setLookupResults] = useState([]);
  const [lookupMessage, setLookupMessage] = useState('');
  const { formRef, scrollToForm } = useEditFormScroll();

  const save = async (e) => {
    e.preventDefault();
    const total = parseInt(formData.cantidad_total, 10) || 1;
    const payload = {
      titulo: formData.titulo,
      autor: formData.autor || null,
      isbn: formData.isbn || null,
      categoria: formData.categoria || null,
      ubicacion: formData.ubicacion || null,
      portada_url: formData.portada_url || null,
      cantidad_total: total,
    };

    // Availability is derived by the database from active loans. Only a new
    // catalog record starts with all of its copies available.
    if (!editId) {
      payload.cantidad_disponible = total;
      payload.estado = total > 0 ? 'disponible' : 'prestado';
    }

    const { error } = editId
      ? await supabase.from('libros').update(payload).eq('id', editId)
      : await supabase.from('libros').insert(conBiblioteca([payload], bibliotecaId));

    if (error) return toastError(error.message);
    toastSuccess(editId ? 'Libro actualizado.' : 'Libro agregado.');
    setEditId(null);
    setFormData(empty);
    setShowForm(false);
    await onReload();
  };

  const runLookup = async () => {
    if (!lookupTerm.trim()) return;
    setLookupLoading(true);
    setLookupMessage('');
    setLookupResults([]);
    try {
      const results = await fetchBookCandidates(lookupTerm);
      if (!results.length) {
        setLookupMessage('No se encontraron resultados. Podés completar los datos manualmente.');
        return;
      }
      setLookupResults(results);
    } catch (error) {
      toastError(`Error buscando metadatos: ${error.message}`);
    } finally {
      setLookupLoading(false);
    }
  };

  const applyLookup = (book) => {
    setFormData((prev) => ({
      ...prev,
      titulo: book.titulo || prev.titulo,
      autor: book.autor || prev.autor,
      isbn: book.isbn || prev.isbn,
      categoria: book.categoria || prev.categoria,
      portada_url: book.portada_url || prev.portada_url,
    }));
    setLookupResults([]);
    setLookupMessage('Datos aplicados al formulario.');
  };

  const edit = (row) => {
    setEditId(row.id);
    setFormData({
      titulo: row.titulo || '',
      autor: row.autor || '',
      isbn: row.isbn || '',
      categoria: row.categoria || '',
      ubicacion: row.ubicacion || '',
      cantidad_total: String(row.cantidad_total || 1),
      portada_url: row.portada_url || '',
    });
    setShowForm(true);
    setTimeout(scrollToForm, 20);
  };

  const remove = async (id) => {
    const ok = await confirmAction({ title: 'Eliminar libro', text: 'Esta acción removerá el libro del catálogo.', confirmText: 'Sí, eliminar' });
    if (!ok) return;
    const { error } = await supabase.from('libros').delete().eq('id', id);
    if (error) return toastError(error.message);
    toastSuccess('Libro eliminado.');
    await onReload();
  };

  return (
    <section className="space-y-6">
      <ModuleHeader title="Módulo de Catalogación" icon={Library} color="amber" showForm={showForm} setShowForm={setShowForm} onOpen={scrollToForm} />
      {showForm && (
        <div ref={formRef} className="space-y-4">
          <div className="bg-white rounded-2xl shadow-xl p-6 border-l-8 border-secundario-400">
            <h3 className="text-xl font-bold text-gray-800 mb-3">Autocompletar desde internet</h3>
            <div className="flex flex-col md:flex-row gap-3">
              <Input value={lookupTerm} onChange={(e) => setLookupTerm(e.target.value)} placeholder="Buscar por ISBN o título..." className="flex-1" />
              <button
                type="button"
                onClick={runLookup}
                disabled={lookupLoading}
                className="bg-gradient-to-r from-primario-600 to-secundario-700 text-white font-semibold px-4 py-3 rounded-xl disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {lookupLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                Buscar
              </button>
            </div>
            {lookupMessage && <p className="text-primario-700 bg-primario-50 rounded-lg px-3 py-2 mt-3 text-sm font-medium">{lookupMessage}</p>}
            {lookupResults.length > 0 && (
              <div className="mt-3 space-y-2">
                {lookupResults.map((book, idx) => (
                  <button
                    key={`${book.titulo}-${idx}`}
                    type="button"
                    onClick={() => applyLookup(book)}
                    className="w-full text-left bg-primario-50 hover:bg-primario-100 border border-primario-200 rounded-lg p-3"
                  >
                    <p className="font-semibold text-primario-900">{book.titulo}</p>
                    <p className="text-sm text-primario-700">{book.autor || 'Autor no especificado'} · {book.isbn || 'ISBN sin dato'}</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={save} className="bg-white rounded-2xl shadow-xl p-6 space-y-4 border-l-8 border-primario-500">
            <FormGrid>
              <Input value={formData.titulo} onChange={(e) => setFormData({ ...formData, titulo: e.target.value })} placeholder="Título" required />
              <Input value={formData.autor} onChange={(e) => setFormData({ ...formData, autor: e.target.value })} placeholder="Autor" />
              <Input value={formData.isbn} onChange={(e) => setFormData({ ...formData, isbn: e.target.value })} placeholder="ISBN" />
              <Input value={formData.categoria} onChange={(e) => setFormData({ ...formData, categoria: e.target.value })} placeholder="Categoría" />
              <Input value={formData.ubicacion} onChange={(e) => setFormData({ ...formData, ubicacion: e.target.value })} placeholder="Ubicación" />
              <Input type="number" min="1" value={formData.cantidad_total} onChange={(e) => setFormData({ ...formData, cantidad_total: e.target.value })} placeholder="Cantidad" />
              <Input value={formData.portada_url} onChange={(e) => setFormData({ ...formData, portada_url: e.target.value })} placeholder="URL de portada" className="md:col-span-2" />
              {formData.portada_url && (
                <div className="md:col-span-1 flex items-center">
                  <img src={formData.portada_url} alt="Portada" className="w-20 h-28 object-cover rounded-lg border border-primario-200" />
                </div>
              )}
            </FormGrid>
            <SubmitButton>{editId ? 'Guardar cambios' : 'Guardar libro'}</SubmitButton>
          </form>
        </div>
      )}

      <SimpleTable
        headers={['Título', 'Autor', 'ISBN', 'Stock', 'Acciones']}
        rows={libros.map((l) => [
          l.titulo,
          l.autor || '-',
          l.isbn || '-',
          `${l.cantidad_disponible ?? 0}/${l.cantidad_total ?? 0}`,
          <ActionButtons key={l.id} onEdit={() => edit(l)} onDelete={() => remove(l.id)} />,
        ])}
      />
    </section>
  );
}
