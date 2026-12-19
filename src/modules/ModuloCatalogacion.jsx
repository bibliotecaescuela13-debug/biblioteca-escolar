import React, { useState } from 'react';
import { Library, Lock } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { conBiblioteca } from '../services/tablas';
import { ActionButtons, ModuleHeader, SimpleTable, FormGrid, Input, SubmitButton } from '../components/ui';
import { useEditFormScroll } from '../hooks/useEditFormScroll';
import { BuscadorObras } from '../components/catalogacion/BuscadorObras';
import { actualizarObra, puedeEditarObra } from '../services/obras';

export function ModuloCatalogacion({ bibliotecaId, libros, onReload, toastSuccess, toastError, confirmAction }) {
  const empty = { titulo: '', autor: '', isbn: '', categoria: '', ubicacion: '', cantidad_total: '1', portada_url: '' };
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [formData, setFormData] = useState(empty);
  // Obra del catálogo compartido vinculada (spec 006 R16) y si esta cuenta puede editar su ficha (R18).
  const [obraId, setObraId] = useState(null);
  const [fichaEditable, setFichaEditable] = useState(true);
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

    if (!editId && obraId) payload.obra_id = obraId; // si no, el trigger busca o crea la obra

    const { error } = editId
      ? await supabase.from('libros').update(payload).eq('id', editId)
      : await supabase.from('libros').insert(conBiblioteca([payload], bibliotecaId));

    if (error) return toastError(error.message);
    // La ficha de la obra sigue a su único ejemplar; si es compartida, no se toca (R18).
    if (editId && obraId && fichaEditable) {
      try {
        await actualizarObra(obraId, payload);
      } catch (err) {
        toastError(`El libro se guardó, pero no la ficha compartida: ${err.message}`);
      }
    }
    toastSuccess(editId ? 'Libro actualizado.' : 'Libro agregado.');
    cerrarFormulario();
    await onReload();
  };

  const cerrarFormulario = () => {
    setEditId(null);
    setObraId(null);
    setFichaEditable(true);
    setFormData(empty);
    setShowForm(false);
  };

  const aplicarObra = (libro, idObra) => {
    setObraId(idObra);
    setFichaEditable(!idObra); // una obra existente se usa tal cual; corregirla es otro paso (editar)
    setFormData((prev) => ({
      ...prev,
      titulo: libro.titulo || prev.titulo,
      autor: libro.autor || prev.autor,
      isbn: libro.isbn || prev.isbn,
      categoria: libro.categoria || prev.categoria,
      portada_url: libro.portada_url || prev.portada_url,
    }));
  };

  const desvincular = () => {
    setObraId(null);
    setFichaEditable(true);
  };

  const edit = async (row) => {
    setEditId(row.id);
    setObraId(row.obra_id || null);
    try {
      setFichaEditable(await puedeEditarObra(row.obra_id));
    } catch {
      setFichaEditable(false); // ante la duda, no ofrecer lo que la base va a rechazar
    }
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
      <ModuleHeader title="Módulo de Catalogación" icon={Library} color="amber" showForm={showForm} setShowForm={(abrir) => (abrir ? setShowForm(true) : cerrarFormulario())} onOpen={scrollToForm} />
      {showForm && (
        <div ref={formRef} className="space-y-4">
          {!editId && <BuscadorObras onElegir={aplicarObra} toastError={toastError} />}

          <form onSubmit={save} className="bg-white rounded-2xl shadow-xl p-6 space-y-4 border-l-8 border-primario-500">
            {!fichaEditable && (
              <div className="flex items-start gap-2 bg-primario-50 border border-primario-200 rounded-lg px-3 py-2 text-sm text-primario-900">
                <Lock className="w-4 h-4 mt-0.5 shrink-0" />
                <p>
                  {editId
                    ? 'Ficha compartida con otra biblioteca: solo el super admin puede cambiar título, autor, ISBN, categoría o portada. Acá podés editar la ubicación y la cantidad.'
                    : 'Usando la ficha del catálogo compartido. Completá la ubicación y la cantidad de este ejemplar.'}
                  {!editId && (
                    <button type="button" onClick={desvincular} className="ml-1 underline font-semibold">Cargar una ficha propia</button>
                  )}
                </p>
              </div>
            )}
            <FormGrid>
              <Input value={formData.titulo} onChange={(e) => setFormData({ ...formData, titulo: e.target.value })} disabled={!fichaEditable} placeholder="Título" required />
              <Input value={formData.autor} onChange={(e) => setFormData({ ...formData, autor: e.target.value })} disabled={!fichaEditable} placeholder="Autor" />
              <Input value={formData.isbn} onChange={(e) => setFormData({ ...formData, isbn: e.target.value })} disabled={!fichaEditable} placeholder="ISBN" />
              <Input value={formData.categoria} onChange={(e) => setFormData({ ...formData, categoria: e.target.value })} disabled={!fichaEditable} placeholder="Categoría" />
              <Input value={formData.ubicacion} onChange={(e) => setFormData({ ...formData, ubicacion: e.target.value })} placeholder="Ubicación" />
              <Input type="number" min="1" value={formData.cantidad_total} onChange={(e) => setFormData({ ...formData, cantidad_total: e.target.value })} placeholder="Cantidad" />
              <Input value={formData.portada_url} onChange={(e) => setFormData({ ...formData, portada_url: e.target.value })} disabled={!fichaEditable} placeholder="URL de portada" className="md:col-span-2" />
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
