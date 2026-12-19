import React, { useEffect, useState } from 'react';
import { Library, Lock } from 'lucide-react';
import { actualizar, borrar } from '../services/escrituras';
import { LIBRO_VACIO, filaLibro, filaObra, formLibro } from '../services/formularios';
import { PROCEDENCIAS, agregarEjemplares, cargarAreas, cargarMaterias, crearLibro, mensajeCatalogo, registrarMaterias, signaturaSugerida } from '../services/catalogo';
import { FichaClasificacion } from '../components/catalogacion/FichaClasificacion';
import { PanelEjemplares } from '../components/catalogacion/PanelEjemplares';
import { ChipCdu } from '../components/catalogacion/ChipCdu';
import { PanelEtiquetas } from '../components/catalogacion/PanelEtiquetas';
import { PanelDigitales } from '../components/catalogacion/PanelDigitales';
import { PanelInventario } from '../components/catalogacion/PanelInventario';
import { PanelCatalogarRapido } from '../components/catalogacion/PanelCatalogarRapido';
import { useCrud } from '../hooks/useCrud';
import { ActionButtons, ModuleHeader, SimpleTable, FormGrid, Input, Select, SubmitButton } from '../components/ui';
import { BuscadorObras } from '../components/catalogacion/BuscadorObras';
import { actualizarObra, puedeEditarObra } from '../services/obras';

// Solo los campos de clasificación de un formulario (al elegir una obra existente).
const clasificacionDe = ({ cdu_clase, cdu, niveles, areas, materias, genero, tipo_material }) =>
  ({ cdu_clase, cdu, niveles, areas, materias, genero, tipo_material });

export function ModuloCatalogacion({ bibliotecaId, nombreBiblioteca, libros, onReload, toastSuccess, toastError, confirmAction }) {
  const crud = useCrud({ vacio: LIBRO_VACIO, onReload, toastSuccess, toastError, confirmAction });
  const { showForm, setShowForm, editId, formData, setFormData, campo, formRef, scrollToForm } = crud;
  // Obra del catálogo compartido vinculada (spec 006 R16) y si esta cuenta puede editar su ficha (R18).
  const [obraId, setObraId] = useState(null);
  const [fichaEditable, setFichaEditable] = useState(true);
  const [areas, setAreas] = useState([]);
  const [materias, setMaterias] = useState([]);
  const [pestania, setPestania] = useState('catalogar'); // 'catalogar' (spec 011) | 'libros' | 'digitales' | 'inventario' | 'etiquetas' (spec 008)
  const libroEditado = libros.find((l) => l.id === editId);

  useEffect(() => {
    Promise.all([cargarAreas(bibliotecaId), cargarMaterias(bibliotecaId)])
      .then(([a, m]) => { setAreas(a); setMaterias(m); })
      .catch((err) => toastError(`No se cargaron áreas y materias: ${err.message}`));
  }, [bibliotecaId, toastError]);

  const cerrarFormulario = () => {
    setObraId(null);
    setFichaEditable(true);
    crud.cerrar();
  };

  const save = async (e) => {
    e.preventDefault();
    const form = { ...formData, signatura: formData.signatura || signaturaSugerida(formData) };
    const fila = filaLibro(form, { editando: Boolean(editId), obraId });
    const obra = filaObra(form);
    const ok = await crud.guardar(async () => {
      let idObra = obraId;
      let editable = fichaEditable;
      if (editId) {
        await actualizar('libros', editId, fila);
      } else {
        const cantidad = parseInt(form.cantidad_total, 10) || 1;
        const creado = await crearLibro(fila, bibliotecaId);
        await agregarEjemplares(creado.id, cantidad, form.procedencia);
        idObra = creado.obra_id;
        // Obra nueva (la creó el trigger) o propia: se puede clasificar; si es compartida, no (R18).
        editable = await puedeEditarObra(idObra).catch(() => false);
      }
      if (idObra && editable) {
        try {
          await actualizarObra(idObra, obra);
          await registrarMaterias(bibliotecaId, obra.materias);
        } catch (err) {
          toastError(`El libro se guardó, pero no la ficha compartida: ${err.message}`);
        }
      }
    }, { creado: 'Libro agregado.', actualizado: 'Libro actualizado.' });
    if (ok) {
      cerrarFormulario();
      cargarMaterias(bibliotecaId).then(setMaterias).catch(() => {});
    }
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
      ...(idObra ? clasificacionDe(formLibro({ obras: libro })) : {}),
      cantidad_total: prev.cantidad_total,
      procedencia: prev.procedencia,
      ubicacion: prev.ubicacion,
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
    crud.confirmarY(
      { title: 'Eliminar libro', text: 'Solo se puede eliminar un libro sin ejemplares ni préstamos. Si tiene, dalos de baja.', confirmText: 'Sí, eliminar' },
      () => borrar('libros', id).catch((err) => { throw new Error(mensajeCatalogo(err)); }),
      'Libro eliminado.',
    );

  return (
    <section className="space-y-6">
      <ModuleHeader title="Módulo de Catalogación" icon={Library} color="amber" showForm={showForm} setShowForm={(abrir) => { setPestania('libros'); return abrir ? setShowForm(true) : cerrarFormulario(); }} onOpen={scrollToForm} />
      <div className="flex flex-wrap gap-2" role="tablist">
        {[['catalogar', 'Catalogar'], ['libros', 'Libros y ejemplares'], ['digitales', 'Digitales'], ['inventario', 'Inventario'], ['etiquetas', 'Etiquetas']].map(([id, texto]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={pestania === id}
            onClick={() => setPestania(id)}
            className={`px-4 py-2 rounded-xl font-semibold ${pestania === id ? 'bg-primario-600 text-white' : 'bg-white text-gray-700 hover:bg-primario-50'}`}
          >
            {texto}
          </button>
        ))}
      </div>
      {pestania === 'catalogar' && (
        <PanelCatalogarRapido
          bibliotecaId={bibliotecaId}
          libros={libros}
          areas={areas}
          materias={materias}
          onReload={onReload}
          onEditar={(libro) => { setPestania('libros'); edit(libro); }}
          toastSuccess={toastSuccess}
          toastError={toastError}
        />
      )}
      {pestania === 'digitales' && (
        <PanelDigitales bibliotecaId={bibliotecaId} areas={areas} materias={materias} toastSuccess={toastSuccess} toastError={toastError} confirmAction={confirmAction} />
      )}
      {pestania === 'inventario' && (
        <PanelInventario bibliotecaId={bibliotecaId} libros={libros} onReload={onReload} toastSuccess={toastSuccess} toastError={toastError} confirmAction={confirmAction} />
      )}
      {pestania === 'etiquetas' && (
        <PanelEtiquetas bibliotecaId={bibliotecaId} biblioteca={nombreBiblioteca} libros={libros} toastError={toastError} />
      )}
      {pestania === 'libros' && showForm && (
        <div ref={formRef} className="space-y-4">
          {!editId && <BuscadorObras onElegir={aplicarObra} toastError={toastError} />}

          <form onSubmit={save} className="bg-white rounded-2xl shadow-xl p-6 space-y-4 border-l-8 border-primario-500">
            {!fichaEditable && (
              <div className="flex items-start gap-2 bg-primario-50 border border-primario-200 rounded-lg px-3 py-2 text-sm text-primario-900">
                <Lock className="w-4 h-4 mt-0.5 shrink-0" />
                <p>
                  {editId
                    ? 'Ficha compartida con otra biblioteca: solo el super admin puede cambiar la ficha y la clasificación. Acá podés editar la ubicación, la signatura y los ejemplares.'
                    : 'Usando la ficha del catálogo compartido. Completá la ubicación y la cantidad de ejemplares.'}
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
              {!editId && (
                <div className="flex gap-2">
                  <Input type="number" min="1" max="200" value={formData.cantidad_total} onChange={campo('cantidad_total')} placeholder="Ejemplares" title="Cantidad de ejemplares" className="w-28" />
                  <Select value={formData.procedencia} onChange={campo('procedencia')} options={PROCEDENCIAS.filter(([v]) => v !== 'desconocida')} className="flex-1" />
                </div>
              )}
              <Input value={formData.portada_url} onChange={campo('portada_url')} disabled={!fichaEditable} placeholder="URL de portada" className="md:col-span-2" />
              {formData.portada_url && (
                <div className="md:col-span-1 flex items-center">
                  <img src={formData.portada_url} alt="Portada" className="w-20 h-28 object-cover rounded-lg border border-primario-200" />
                </div>
              )}
            </FormGrid>
            <FichaClasificacion formData={formData} setFormData={setFormData} campo={campo} areas={areas} materias={materias} editable={fichaEditable} />
            <SubmitButton>{editId ? 'Guardar cambios' : 'Guardar libro'}</SubmitButton>
          </form>
          {libroEditado && (
            <PanelEjemplares libro={libroEditado} onCambio={onReload} toastSuccess={toastSuccess} toastError={toastError} confirmAction={confirmAction} />
          )}
        </div>
      )}

      {pestania === 'libros' && <SimpleTable
        headers={['Signatura', 'Título', 'Autor', 'ISBN', 'Stock', 'Acciones']}
        rows={libros.map((l) => [
          <span key="s" className="flex items-center gap-1 font-mono text-sm"><ChipCdu clase={l.obras?.cdu_clase} />{l.signatura || ''}</span>,
          l.titulo,
          l.autor || '-',
          l.isbn || '-',
          `${l.cantidad_disponible ?? 0}/${l.cantidad_total ?? 0}`,
          <ActionButtons key={l.id} onEdit={() => edit(l)} onDelete={() => remove(l.id)} />,
        ])}
      />}
    </section>
  );
}
