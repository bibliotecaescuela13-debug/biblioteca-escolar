import React, { useState } from 'react';
import { hoyIso } from '../lib/fechas';
import { Video } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { conBiblioteca } from '../services/tablas';
import { ActionButtons, ModuleHeader, SimpleTable, Input, Select, SubmitButton } from '../components/ui';
import { useEditFormScroll } from '../hooks/useEditFormScroll';

export function ModuloVideo({ bibliotecaId, usuarios, servicios, onReload, toastSuccess, toastError, confirmAction }) {
  const empty = { usuario_id: '', proposito: '', duracion_minutos: '', hora_inicio: '', detalles: '' };
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [formData, setFormData] = useState(empty);
  const { formRef, scrollToForm } = useEditFormScroll();

  const save = async (e) => {
    e.preventDefault();
    const usuario = usuarios.find((u) => u.id === formData.usuario_id);
    if (!usuario) return toastError('Debes seleccionar un usuario válido.');

    const payload = {
      usuario_id: formData.usuario_id,
      usuario_nombre: usuario.nombre,
      proposito: formData.proposito,
      duracion_minutos: formData.duracion_minutos ? parseInt(formData.duracion_minutos, 10) : null,
      hora_inicio: formData.hora_inicio,
      detalles: formData.detalles || null,
      fecha: hoyIso(),
    };

    const { error } = editId ? await supabase.from('servicios_video').update(payload).eq('id', editId) : await supabase.from('servicios_video').insert(conBiblioteca([payload], bibliotecaId));
    if (error) return toastError(error.message);
    toastSuccess(editId ? 'Uso de sala actualizado.' : 'Uso de sala registrado.');
    setEditId(null);
    setFormData(empty);
    setShowForm(false);
    await onReload();
  };

  const edit = (row) => {
    setEditId(row.id);
    setFormData({ usuario_id: row.usuario_id || '', proposito: row.proposito || '', duracion_minutos: row.duracion_minutos || '', hora_inicio: row.hora_inicio || '', detalles: row.detalles || '' });
    setShowForm(true);
    setTimeout(scrollToForm, 20);
  };

  const remove = async (id) => {
    const ok = await confirmAction({ title: 'Eliminar uso de sala', text: 'Se eliminará el registro seleccionado.', confirmText: 'Sí, eliminar' });
    if (!ok) return;
    const { error } = await supabase.from('servicios_video').delete().eq('id', id);
    if (error) return toastError(error.message);
    toastSuccess('Registro eliminado.');
    await onReload();
  };

  return (
    <section className="space-y-6">
      <ModuleHeader title="Sala de Video" icon={Video} color="orange" showForm={showForm} setShowForm={setShowForm} onOpen={scrollToForm} />
      {showForm && (
        <form ref={formRef} onSubmit={save} className="bg-white rounded-2xl shadow-xl p-6 space-y-4 border-l-8 border-secundario-500">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select value={formData.usuario_id} onChange={(e) => setFormData({ ...formData, usuario_id: e.target.value })} required options={[['', 'Seleccionar usuario...'], ...usuarios.map((u) => [u.id, `${u.nombre} (${u.tipo})`])]} />
            <Input required value={formData.proposito} onChange={(e) => setFormData({ ...formData, proposito: e.target.value })} placeholder="Propósito" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input required type="time" value={formData.hora_inicio} onChange={(e) => setFormData({ ...formData, hora_inicio: e.target.value })} />
            <Input min="1" type="number" value={formData.duracion_minutos} onChange={(e) => setFormData({ ...formData, duracion_minutos: e.target.value })} placeholder="Duración (min)" />
            <Input value={formData.detalles} onChange={(e) => setFormData({ ...formData, detalles: e.target.value })} placeholder="Detalles" />
          </div>
          <SubmitButton>{editId ? 'Guardar cambios' : 'Guardar registro'}</SubmitButton>
        </form>
      )}

      <SimpleTable headers={['Fecha', 'Usuario', 'Propósito', 'Hora', 'Duración', 'Acciones']} rows={servicios.map((s) => [new Date(s.fecha).toLocaleDateString('es'), s.usuario_nombre, s.proposito, s.hora_inicio, s.duracion_minutos ? `${s.duracion_minutos} min` : '-', <ActionButtons key={s.id} onEdit={() => edit(s)} onDelete={() => remove(s.id)} />])} />
    </section>
  );
}
