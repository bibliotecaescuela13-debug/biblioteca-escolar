import React, { useState } from 'react';
import { hoyIso } from '../lib/fechas';
import { Download, Plus, Upload, Users, X } from 'lucide-react';
import { borrar, crear, guardar } from '../services/escrituras';
import { USUARIO_VACIO, formUsuario } from '../services/formularios';
import { useCrud } from '../hooks/useCrud';
import { downloadExcelTemplate, exportToCSV, parseUsuariosCSV } from '../lib/exportUtils';
import { ActionButtons, SimpleTable, FormGrid, Input, Select, SubmitButton } from '../components/ui';

export function ModuloUsuarios({ bibliotecaId, usuarios, onReload, toastSuccess, toastError, confirmAction }) {
  const [showImport, setShowImport] = useState(false);
  const crud = useCrud({ vacio: USUARIO_VACIO, onReload, toastSuccess, toastError, confirmAction });
  const { showForm, setShowForm, editId, formData, campo, formRef, scrollToForm } = crud;

  const save = (e) => {
    e.preventDefault();
    crud.guardar(() => guardar('usuarios', editId, formData, bibliotecaId), { creado: 'Usuario creado.', actualizado: 'Usuario actualizado.' });
  };

  const edit = (u) => crud.abrirEdicion(u.id, formUsuario(u));

  const remove = (id) =>
    crud.confirmarY(
      { title: 'Eliminar usuario', text: 'Se eliminará el usuario. Si tiene préstamos, reservas o impresiones registradas, la base no lo permite.', confirmText: 'Sí, eliminar' },
      () => borrar('usuarios', id),
      'Usuario eliminado.',
    );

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
    if (await crud.ejecutar(() => crear('usuarios', rows, bibliotecaId), `${rows.length} usuarios importados.`)) setShowImport(false);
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
            <Input required value={formData.nombre} onChange={campo('nombre')} placeholder="Nombre" />
            <Select value={formData.tipo} onChange={campo('tipo')} options={[['docente', 'Docente'], ['padre', 'Padre'], ['estudiante', 'Estudiante']]} />
            <Input value={formData.identificacion} onChange={campo('identificacion')} placeholder="Identificación" />
            <Input value={formData.grado} onChange={campo('grado')} placeholder="Grado" />
            <Input value={formData.seccion} onChange={campo('seccion')} placeholder="Sección" />
            <Input value={formData.telefono} onChange={campo('telefono')} placeholder="Teléfono" />
            <Input type="email" value={formData.email} onChange={campo('email')} placeholder="Email" className="md:col-span-2" />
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
