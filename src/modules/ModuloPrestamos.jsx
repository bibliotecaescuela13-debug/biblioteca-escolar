import React from 'react';
import { hoyIso } from '../lib/fechas';
import { BookOpen } from 'lucide-react';
import { actualizar, borrar, guardar } from '../services/escrituras';
import { PRESTAMO_VACIO, filaPrestamo, formPrestamo } from '../services/formularios';
import { useCrud } from '../hooks/useCrud';
import { ActionButtons, ModuleHeader, Input, Select, SubmitButton } from '../components/ui';

export function ModuloPrestamos({ bibliotecaId, libros, usuarios, prestamos, onReload, toastSuccess, toastError, confirmAction }) {
  const crud = useCrud({ vacio: PRESTAMO_VACIO, onReload, toastSuccess, toastError, confirmAction });
  const { showForm, setShowForm, editId, formData, campo, formRef, scrollToForm } = crud;

  const librosDisponibles = libros.filter((l) => (l.cantidad_disponible ?? 0) > 0);

  const save = (e) => {
    e.preventDefault();
    const { fila, error } = filaPrestamo(formData, { usuarios, libros, hoy: hoyIso(), editando: Boolean(editId) });
    if (error) return toastError(error);
    crud.guardar(() => guardar('prestamos', editId, fila, bibliotecaId), { creado: 'Préstamo registrado.', actualizado: 'Préstamo actualizado.' });
  };

  const edit = (row) => crud.abrirEdicion(row.id, formPrestamo(row));

  const remove = (id) =>
    crud.confirmarY({ title: 'Eliminar préstamo', text: 'Se eliminará el registro de préstamo.', confirmText: 'Sí, eliminar' }, () => borrar('prestamos', id), 'Préstamo eliminado.');

  const markReturned = (row) =>
    crud.confirmarY(
      { title: 'Registrar devolución', text: `¿Confirmás la devolución de "${row.libro_titulo}"?`, confirmText: 'Registrar' },
      () => actualizar('prestamos', row.id, { estado: 'devuelto', fecha_devolucion_real: hoyIso() }),
      'Devolución registrada.',
    );

  const today = hoyIso();

  return (
    <section className="space-y-6">
      <ModuleHeader title="Módulo de Préstamos" icon={BookOpen} color="blue" showForm={showForm} setShowForm={setShowForm} onOpen={scrollToForm} />
      {showForm && (
        <form ref={formRef} onSubmit={save} className="bg-white rounded-2xl shadow-xl p-6 space-y-4 border-l-8 border-blue-500">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              required
              value={formData.usuario_id}
              onChange={campo('usuario_id')}
              options={[['', 'Seleccionar usuario...'], ...usuarios.map((u) => [u.id, `${u.nombre} (${u.tipo})`])]}
            />
            <Select
              required
              value={formData.libro_id}
              onChange={campo('libro_id')}
              options={[['', 'Seleccionar libro disponible...'], ...librosDisponibles.map((l) => [l.id, `${l.titulo} — ${l.autor || 'Sin autor'} `])]}
            />
            <Input
              required
              type="date"
              value={formData.fecha_devolucion_esperada}
              onChange={campo('fecha_devolucion_esperada')}
            />
            <Input value={formData.notas} onChange={campo('notas')} placeholder="Notas (opcional)" />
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
