import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { conBiblioteca } from '../services/tablas';
import { ActionButtons, ModuleHeader, SimpleTable, Input, Select, SubmitButton } from '../components/ui';
import { useEditFormScroll } from '../hooks/useEditFormScroll';

export function ModuloLectura({ bibliotecaId, actividades, onReload, toastSuccess, toastError, confirmAction }) {
  const empty = { nombre_actividad: '', tipo: 'taller', descripcion: '', fecha: new Date().toISOString().split('T')[0], participantes: '', responsable: '' };
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [formData, setFormData] = useState(empty);
  const { formRef, scrollToForm } = useEditFormScroll();

  const save = async (e) => {
    e.preventDefault();
    const payload = { ...formData, descripcion: formData.descripcion || null, participantes: formData.participantes ? parseInt(formData.participantes, 10) : null, responsable: formData.responsable || null };
    const { error } = editId ? await supabase.from('actividades_lectura').update(payload).eq('id', editId) : await supabase.from('actividades_lectura').insert(conBiblioteca([payload], bibliotecaId));
    if (error) return toastError(error.message);
    toastSuccess(editId ? 'Actividad actualizada.' : 'Actividad registrada.');
    setEditId(null);
    setFormData(empty);
    setShowForm(false);
    await onReload();
  };

  const edit = (row) => {
    setEditId(row.id);
    setFormData({ nombre_actividad: row.nombre_actividad || '', tipo: row.tipo || 'taller', descripcion: row.descripcion || '', fecha: row.fecha || new Date().toISOString().split('T')[0], participantes: row.participantes || '', responsable: row.responsable || '' });
    setShowForm(true);
    setTimeout(scrollToForm, 20);
  };

  const remove = async (id) => {
    const ok = await confirmAction({ title: 'Eliminar actividad', text: 'Se eliminará la actividad seleccionada.', confirmText: 'Sí, eliminar' });
    if (!ok) return;
    const { error } = await supabase.from('actividades_lectura').delete().eq('id', id);
    if (error) return toastError(error.message);
    toastSuccess('Actividad eliminada.');
    await onReload();
  };

  return (
    <section className="space-y-6">
      <ModuleHeader title="Promoción de Lectura" icon={Sparkles} color="green" showForm={showForm} setShowForm={setShowForm} onOpen={scrollToForm} />
      {showForm && (
        <form ref={formRef} onSubmit={save} className="bg-white rounded-2xl shadow-xl p-6 space-y-4 border-l-8 border-green-500">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input required value={formData.nombre_actividad} onChange={(e) => setFormData({ ...formData, nombre_actividad: e.target.value })} placeholder="Nombre actividad" />
            <Select value={formData.tipo} onChange={(e) => setFormData({ ...formData, tipo: e.target.value })} options={[['taller', 'Taller'], ['club', 'Club'], ['evento', 'Evento'], ['presentacion', 'Presentación']]} />
          </div>
          <Input as="textarea" value={formData.descripcion} onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })} placeholder="Descripción" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input required type="date" value={formData.fecha} onChange={(e) => setFormData({ ...formData, fecha: e.target.value })} />
            <Input min="1" type="number" value={formData.participantes} onChange={(e) => setFormData({ ...formData, participantes: e.target.value })} placeholder="Participantes" />
            <Input value={formData.responsable} onChange={(e) => setFormData({ ...formData, responsable: e.target.value })} placeholder="Responsable" />
          </div>
          <SubmitButton>{editId ? 'Guardar cambios' : 'Guardar actividad'}</SubmitButton>
        </form>
      )}

      <SimpleTable headers={['Actividad', 'Tipo', 'Fecha', 'Participantes', 'Acciones']} rows={actividades.map((a) => [a.nombre_actividad, a.tipo, new Date(a.fecha).toLocaleDateString('es'), a.participantes || '-', <ActionButtons key={a.id} onEdit={() => edit(a)} onDelete={() => remove(a.id)} />])} />
    </section>
  );
}
