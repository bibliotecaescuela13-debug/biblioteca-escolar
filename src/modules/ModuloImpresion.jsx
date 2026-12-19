import React, { useState } from 'react';
import { hoyIso } from '../lib/fechas';
import { Printer } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { conBiblioteca } from '../services/tablas';
import { ActionButtons, ModuleHeader, SimpleTable, Input, Select, SubmitButton } from '../components/ui';
import { useEditFormScroll } from '../hooks/useEditFormScroll';

export function ModuloImpresion({ bibliotecaId, usuarios, servicios, onReload, toastSuccess, toastError, confirmAction }) {
  const empty = { usuario_id: '', cantidad_copias: '', tipo_impresion: 'blanco_negro', costo: '', detalles: '' };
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
      cantidad_copias: parseInt(formData.cantidad_copias, 10),
      tipo_impresion: formData.tipo_impresion,
      costo: formData.costo || null,
      detalles: formData.detalles || null,
      fecha: hoyIso(),
      hora: new Date().toTimeString().split(' ')[0],
    };

    const { error } = editId ? await supabase.from('servicios_impresion').update(payload).eq('id', editId) : await supabase.from('servicios_impresion').insert(conBiblioteca([payload], bibliotecaId));
    if (error) return toastError(error.message);
    toastSuccess(editId ? 'Registro de impresión actualizado.' : 'Registro de impresión creado.');
    setEditId(null);
    setFormData(empty);
    setShowForm(false);
    await onReload();
  };

  const edit = (row) => {
    setEditId(row.id);
    setFormData({ usuario_id: row.usuario_id || '', cantidad_copias: String(row.cantidad_copias || ''), tipo_impresion: row.tipo_impresion || 'blanco_negro', costo: row.costo || '', detalles: row.detalles || '' });
    setShowForm(true);
    setTimeout(scrollToForm, 20);
  };

  const remove = async (id) => {
    const ok = await confirmAction({ title: 'Eliminar impresión', text: 'Se eliminará el registro de impresión seleccionado.', confirmText: 'Sí, eliminar' });
    if (!ok) return;
    const { error } = await supabase.from('servicios_impresion').delete().eq('id', id);
    if (error) return toastError(error.message);
    toastSuccess('Registro eliminado.');
    await onReload();
  };

  return (
    <section className="space-y-6">
      <ModuleHeader title="Servicio de Impresión" icon={Printer} color="purple" showForm={showForm} setShowForm={setShowForm} onOpen={scrollToForm} />
      {showForm && (
        <form ref={formRef} onSubmit={save} className="bg-white rounded-2xl shadow-xl p-6 space-y-4 border-l-8 border-purple-500">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Select value={formData.usuario_id} onChange={(e) => setFormData({ ...formData, usuario_id: e.target.value })} required options={[['', 'Seleccionar usuario...'], ...usuarios.map((u) => [u.id, `${u.nombre} (${u.tipo})`])]} />
            <Input required min="1" type="number" value={formData.cantidad_copias} onChange={(e) => setFormData({ ...formData, cantidad_copias: e.target.value })} placeholder="Cantidad" />
            <Select value={formData.tipo_impresion} onChange={(e) => setFormData({ ...formData, tipo_impresion: e.target.value })} options={[['blanco_negro', 'Blanco y negro'], ['color', 'Color']]} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input value={formData.costo} onChange={(e) => setFormData({ ...formData, costo: e.target.value })} placeholder="Costo" />
            <Input value={formData.detalles} onChange={(e) => setFormData({ ...formData, detalles: e.target.value })} placeholder="Detalles" />
          </div>
          <SubmitButton>{editId ? 'Guardar cambios' : 'Guardar registro'}</SubmitButton>
        </form>
      )}

      <SimpleTable headers={['Fecha', 'Usuario', 'Copias', 'Tipo', 'Costo', 'Acciones']} rows={servicios.map((s) => [new Date(s.fecha).toLocaleDateString('es'), s.usuario_nombre, s.cantidad_copias, s.tipo_impresion, s.costo || '-', <ActionButtons key={s.id} onEdit={() => edit(s)} onDelete={() => remove(s.id)} />])} />
    </section>
  );
}
