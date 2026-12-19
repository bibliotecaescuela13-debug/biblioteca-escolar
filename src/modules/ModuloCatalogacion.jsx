import React, { useState } from 'react';
import { Library, Lock } from 'lucide-react';
import { borrar, guardar } from '../services/escrituras';
import { LIBRO_VACIO, filaLibro, formLibro } from '../services/formularios';
import { useCrud } from '../hooks/useCrud';
import { ActionButtons, ModuleHeader, SimpleTable, FormGrid, Input, SubmitButton } from '../components/ui';
import { BuscadorObras } from '../components/catalogacion/BuscadorObras';
import { actualizarObra, puedeEditarObra } from '../services/obras';

export function ModuloCatalogacion({ bibliotecaId, libros, onReload, toastSuccess, toastError, confirmAction }) {
  const crud = useCrud({ vacio: LIBRO_VACIO, onReload, toastSuccess, toastError, confirmAction });
  const { showForm, setShowForm, editId, formData, setFormData, campo, formRef, scrollToForm } = crud;
  // Obra del catálogo compartido vinculada (spec 006 R16) y si esta cuenta puede editar su ficha (R18).
  const [obraId, setObraId] = useState(null);
  const [fichaEditable, setFichaEditable] = useState(true);

  const cerrarFormulario = () => {
    setObraId(null);
    setFichaEditable(true);
    crud.cerrar();
  };

  const save = async (e) => {
    e.preventDefault();
    const fila = filaLibro(formData, { editando: Boolean(editId), obraId });
    const ok = await crud.guardar(async () => {
      await guardar('libros', editId, fila, bibliotecaId);
      // La ficha de la obra sigue a su único ejemplar; si es compartida, no se toca (R18).
      if (editId && obraId && fichaEditable) {
        try {
          await actualizarObra(obraId, fila);
        } catch (err) {
          toastError(`El libro se guardó, pero no la ficha compartida: ${err.message}`);
        }
      }
    }, { creado: 'Libro agregado.', actualizado: 'Libro actualizado.' });
    if (ok) cerrarFormulario();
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
    setObraId(row.obra_id || null);
    try {
      setFichaEditable(await puedeEditarObra(row.obra_id));
    } catch {
      setFichaEditable(false); // ante la duda, no ofrecer lo que la base va a rechazar
    }
    crud.abrirEdicion(row.id, formLibro(row));
  };

  const remove = (id) =>
    crud.confirmarY({ title: 'Eliminar libro', text: 'Esta acción removerá el libro del catálogo.', confirmText: 'Sí, eliminar' }, () => borrar('libros', id), 'Libro eliminado.');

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
              <Input value={formData.titulo} onChange={campo('titulo')} disabled={!fichaEditable} placeholder="Título" required />
              <Input value={formData.autor} onChange={campo('autor')} disabled={!fichaEditable} placeholder="Autor" />
              <Input value={formData.isbn} onChange={campo('isbn')} disabled={!fichaEditable} placeholder="ISBN" />
              <Input value={formData.categoria} onChange={campo('categoria')} disabled={!fichaEditable} placeholder="Categoría" />
              <Input value={formData.ubicacion} onChange={campo('ubicacion')} placeholder="Ubicación" />
              <Input type="number" min="1" value={formData.cantidad_total} onChange={campo('cantidad_total')} placeholder="Cantidad" />
              <Input value={formData.portada_url} onChange={campo('portada_url')} disabled={!fichaEditable} placeholder="URL de portada" className="md:col-span-2" />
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
