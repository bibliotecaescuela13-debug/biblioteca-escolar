import React, { useState } from 'react';
import { hoyIso } from '../lib/fechas';
import { Download, Plus, Upload, Users, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { conBiblioteca } from '../services/tablas';
import { downloadExcelTemplate, exportToCSV, parseUsuariosCSV } from '../lib/exportUtils';
import { ActionButtons, SimpleTable, FormGrid, Input, Select, SubmitButton } from '../components/ui';
import { useEditFormScroll } from '../hooks/useEditFormScroll';

export function ModuloUsuarios({ bibliotecaId, usuarios, onReload, toastSuccess, toastError, confirmAction }) {
  const empty = { nombre: '', tipo: 'docente', identificacion: '', grado: '', seccion: '', telefono: '', email: '' };
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [editId, setEditId] = useState(null);
  const [formData, setFormData] = useState(empty);
  const { formRef, scrollToForm } = useEditFormScroll();

  const save = async (e) => {
    e.preventDefault();
    const { error } = editId
      ? await supabase.from('usuarios').update(formData).eq('id', editId)
      : await supabase.from('usuarios').insert(conBiblioteca([formData], bibliotecaId));

    if (error) return toastError(error.message);
    toastSuccess(editId ? 'Usuario actualizado.' : 'Usuario creado.');
    setEditId(null);
    setFormData(empty);
    setShowForm(false);
    await onReload();
  };

  const edit = (u) => {
    setEditId(u.id);
    setFormData({
      nombre: u.nombre || '',
      tipo: u.tipo || 'docente',
      identificacion: u.identificacion || '',
      grado: u.grado || '',
      seccion: u.seccion || '',
      telefono: u.telefono || '',
      email: u.email || '',
    });
    setShowForm(true);
    setTimeout(scrollToForm, 20);
  };

  const remove = async (id) => {
    const ok = await confirmAction({ title: 'Eliminar usuario', text: 'Se eliminará el usuario y sus registros relacionados.', confirmText: 'Sí, eliminar' });
    if (!ok) return;
    const { error } = await supabase.from('usuarios').delete().eq('id', id);
    if (error) return toastError(error.message);
    toastSuccess('Usuario eliminado.');
    await onReload();
  };

  const importCsv = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const text = await file.text();
    const { rows, errors } = parseUsuariosCSV(text);
    if (errors.length) {
      const extra = errors.length > 3 ? ` (y ${errors.length - 3} más)` : '';
      return toastError(`No se importó nada. ${errors.slice(0, 3).join('; ')}${extra}.`);
    }
    if (!rows.length) return toastError('CSV vacío o mal formateado.');

    const { error } = await supabase.from('usuarios').insert(conBiblioteca(rows, bibliotecaId));
    if (error) return toastError(error.message);
    toastSuccess(`${rows.length} usuarios importados.`);
    setShowImport(false);
    await onReload();
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <h2 className="text-3xl font-bold text-gray-800 flex items-center gap-3"><Users className="w-8 h-8 text-blue-600" />Gestión de Usuarios</h2>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => downloadExcelTemplate('usuarios')} className="flex items-center gap-2 bg-gray-600 text-white font-semibold py-2 px-4 rounded-lg"><Download className="w-4 h-4" />Plantilla</button>
          <button onClick={() => setShowImport(!showImport)} className="flex items-center gap-2 bg-teal-600 text-white font-semibold py-2 px-4 rounded-lg"><Upload className="w-4 h-4" />Importar CSV</button>
          <button onClick={() => { if (!exportToCSV(usuarios, `usuarios-${hoyIso()}`)) toastError('No hay datos para exportar.'); }} className="flex items-center gap-2 bg-indigo-600 text-white font-semibold py-2 px-4 rounded-lg"><Download className="w-4 h-4" />Exportar</button>
          <button onClick={() => { setShowForm(!showForm); if (!showForm) setTimeout(scrollToForm, 20); }} className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-bold py-2 px-4 rounded-lg">{showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}{showForm ? 'Cancelar' : 'Registrar'}</button>
        </div>
      </div>

      {showImport && <div className="bg-white rounded-xl shadow p-4"><input type="file" accept=".csv" onChange={importCsv} className="block w-full text-sm" /></div>}

      {showForm && (
        <form ref={formRef} onSubmit={save} className="bg-white rounded-2xl shadow-xl p-6 space-y-4 border-l-8 border-blue-500">
          <FormGrid>
            <Input required value={formData.nombre} onChange={(e) => setFormData({ ...formData, nombre: e.target.value })} placeholder="Nombre" />
            <Select value={formData.tipo} onChange={(e) => setFormData({ ...formData, tipo: e.target.value })} options={[['docente', 'Docente'], ['padre', 'Padre'], ['estudiante', 'Estudiante']]} />
            <Input value={formData.identificacion} onChange={(e) => setFormData({ ...formData, identificacion: e.target.value })} placeholder="Identificación" />
            <Input value={formData.grado} onChange={(e) => setFormData({ ...formData, grado: e.target.value })} placeholder="Grado" />
            <Input value={formData.seccion} onChange={(e) => setFormData({ ...formData, seccion: e.target.value })} placeholder="Sección" />
            <Input value={formData.telefono} onChange={(e) => setFormData({ ...formData, telefono: e.target.value })} placeholder="Teléfono" />
            <Input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} placeholder="Email" className="md:col-span-2" />
          </FormGrid>
          <SubmitButton>{editId ? 'Guardar cambios' : 'Guardar usuario'}</SubmitButton>
        </form>
      )}

      <SimpleTable
        headers={['Nombre', 'Tipo', 'Identificación', 'Grado', 'Contacto', 'Acciones']}
        rows={usuarios.map((u) => [u.nombre, u.tipo, u.identificacion || '-', [u.grado, u.seccion].filter(Boolean).join('-') || '-', u.telefono || u.email || '-', <ActionButtons key={u.id} onEdit={() => edit(u)} onDelete={() => remove(u.id)} />])}
      />
    </section>
  );
}
