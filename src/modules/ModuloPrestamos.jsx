import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { conBiblioteca } from '../services/tablas';
import { ActionButtons, ModuleHeader, Input, Select, SubmitButton } from '../components/ui';
import { useEditFormScroll } from '../hooks/useEditFormScroll';

export function ModuloPrestamos({ bibliotecaId, libros, usuarios, prestamos, onReload, toastSuccess, toastError, confirmAction }) {
  const empty = { usuario_id: '', libro_id: '', fecha_devolucion_esperada: '', notas: '' };
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [formData, setFormData] = useState(empty);
  const { formRef, scrollToForm } = useEditFormScroll();

  const librosDisponibles = libros.filter((l) => (l.cantidad_disponible ?? 0) > 0);

  const save = async (e) => {
    e.preventDefault();
    const usuario = usuarios.find((u) => u.id === formData.usuario_id);
    const libro = libros.find((l) => l.id === formData.libro_id);
    if (!usuario || !libro) return toastError('Seleccioná usuario y libro válidos.');

    const payload = {
      usuario_id: formData.usuario_id,
      libro_id: formData.libro_id,
      usuario_nombre: usuario.nombre,
      libro_titulo: libro.titulo,
      fecha_prestamo: new Date().toISOString().split('T')[0],
      fecha_devolucion_esperada: formData.fecha_devolucion_esperada,
      estado: 'activo',
      notas: formData.notas || null,
    };

    const { error } = editId
      ? await supabase.from('prestamos').update({ ...payload, fecha_devolucion_real: null }).eq('id', editId)
      : await supabase.from('prestamos').insert(conBiblioteca([payload], bibliotecaId));

    if (error) return toastError(error.message);
    toastSuccess(editId ? 'Préstamo actualizado.' : 'Préstamo registrado.');
    setEditId(null);
    setFormData(empty);
    setShowForm(false);
    await onReload();
  };

  const edit = (row) => {
    setEditId(row.id);
    setFormData({
      usuario_id: row.usuario_id || '',
      libro_id: row.libro_id || '',
      fecha_devolucion_esperada: row.fecha_devolucion_esperada || '',
      notas: row.notas || '',
    });
    setShowForm(true);
    setTimeout(scrollToForm, 20);
  };

  const remove = async (id) => {
    const ok = await confirmAction({ title: 'Eliminar préstamo', text: 'Se eliminará el registro de préstamo.', confirmText: 'Sí, eliminar' });
    if (!ok) return;
    const { error } = await supabase.from('prestamos').delete().eq('id', id);
    if (error) return toastError(error.message);
    toastSuccess('Préstamo eliminado.');
    await onReload();
  };

  const markReturned = async (row) => {
    const ok = await confirmAction({ title: 'Registrar devolución', text: `¿Confirmás la devolución de "${row.libro_titulo}"?`, confirmText: 'Registrar' });
    if (!ok) return;
    const { error } = await supabase
      .from('prestamos')
      .update({ estado: 'devuelto', fecha_devolucion_real: new Date().toISOString().split('T')[0] })
      .eq('id', row.id);
    if (error) return toastError(error.message);
    toastSuccess('Devolución registrada.');
    await onReload();
  };

  const today = new Date().toISOString().split('T')[0];

  return (
    <section className="space-y-6">
      <ModuleHeader title="Módulo de Préstamos" icon={BookOpen} color="blue" showForm={showForm} setShowForm={setShowForm} onOpen={scrollToForm} />
      {showForm && (
        <form ref={formRef} onSubmit={save} className="bg-white rounded-2xl shadow-xl p-6 space-y-4 border-l-8 border-blue-500">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              required
              value={formData.usuario_id}
              onChange={(e) => setFormData({ ...formData, usuario_id: e.target.value })}
              options={[['', 'Seleccionar usuario...'], ...usuarios.map((u) => [u.id, `${u.nombre} (${u.tipo})`])]}
            />
            <Select
              required
              value={formData.libro_id}
              onChange={(e) => setFormData({ ...formData, libro_id: e.target.value })}
              options={[['', 'Seleccionar libro disponible...'], ...librosDisponibles.map((l) => [l.id, `${l.titulo} — ${l.autor || 'Sin autor'} `])]}
            />
            <Input
              required
              type="date"
              value={formData.fecha_devolucion_esperada}
              onChange={(e) => setFormData({ ...formData, fecha_devolucion_esperada: e.target.value })}
            />
            <Input value={formData.notas} onChange={(e) => setFormData({ ...formData, notas: e.target.value })} placeholder="Notas (opcional)" />
          </div>
          <SubmitButton>{editId ? 'Guardar cambios' : 'Registrar préstamo'}</SubmitButton>
        </form>
      )}

      <div className="bg-white rounded-2xl shadow-xl overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gradient-to-r from-blue-700 to-indigo-700 text-white">
            <tr>
              {['Fecha', 'Usuario', 'Libro', 'Vence', 'Estado', 'Acciones'].map((h) => (
                <th key={h} className="px-4 py-3 text-left font-bold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {prestamos.map((p) => {
              const vencido = p.estado === 'activo' && p.fecha_devolucion_esperada < today;
              const statusClass = p.estado === 'activo'
                ? 'bg-green-100 text-green-700'
                : p.estado === 'vencido'
                  ? 'bg-red-100 text-red-700'
                  : 'bg-gray-100 text-gray-700';
              return (
                <tr key={p.id} className={vencido ? 'bg-red-50' : 'odd:bg-white even:bg-blue-50/30'}>
                  <td className="px-4 py-3 text-gray-700">{new Date(p.fecha_prestamo).toLocaleDateString('es')}</td>
                  <td className="px-4 py-3 text-gray-700 font-medium">{p.usuario_nombre}</td>
                  <td className="px-4 py-3 text-gray-700">{p.libro_titulo}</td>
                  <td className="px-4 py-3 text-gray-700">{new Date(p.fecha_devolucion_esperada).toLocaleDateString('es')}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${statusClass}`}>{p.estado}</span>
                  </td>
                  <td className="px-4 py-3">
                    <ActionButtons
                      onEdit={() => edit(p)}
                      onDelete={() => remove(p.id)}
                      extraAction={
                        p.estado !== 'devuelto' ? (
                          <button
                            onClick={() => markReturned(p)}
                            className="px-2 py-1 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-800 text-xs font-semibold"
                          >
                            Registrar devolución
                          </button>
                        ) : null
                      }
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
