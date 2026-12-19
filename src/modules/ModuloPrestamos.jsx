import React, { useEffect, useState } from 'react';
import { hoyIso } from '../lib/fechas';
import { BookOpen } from 'lucide-react';
import { actualizar, borrar, guardar } from '../services/escrituras';
import { PRESTAMO_VACIO, filaPrestamo, formPrestamo } from '../services/formularios';
import { useCrud } from '../hooks/useCrud';
import { accionEscaneo, buscarPorInventario, ejemplaresLibres, formatoInventario, leerInventario, mensajeCatalogo } from '../services/catalogo';
import { EscanerInventario } from '../components/prestamos/EscanerInventario';
import { ActionButtons, ModuleHeader, Input, Select, SubmitButton } from '../components/ui';

export function ModuloPrestamos({ bibliotecaId, libros, usuarios, prestamos, onReload, toastSuccess, toastError, confirmAction }) {
  const crud = useCrud({ vacio: PRESTAMO_VACIO, onReload, toastSuccess, toastError, confirmAction });
  const { showForm, setShowForm, editId, formData, setFormData, campo, formRef, scrollToForm } = crud;
  const [ejemplares, setEjemplares] = useState([]);

  const enEdicion = prestamos.find((p) => p.id === editId);
  const librosDisponibles = libros.filter((l) => (l.cantidad_disponible ?? 0) > 0 || l.id === enEdicion?.libro_id);

  // Ejemplares libres del libro elegido (spec 008 R5); en una edición, también el que ya tiene el préstamo.
  useEffect(() => {
    if (!formData.libro_id) return setEjemplares([]);
    let vigente = true;
    ejemplaresLibres(formData.libro_id)
      .then((libres) => {
        if (!vigente) return;
        const propio = enEdicion?.libro_id === formData.libro_id && enEdicion.ejemplar_id;
        const lista = propio && !libres.some((e) => e.id === propio) ? [{ id: propio, inventario: null }, ...libres] : libres;
        setEjemplares(lista);
        setFormData((f) => (lista.some((e) => e.id === f.ejemplar_id) ? f : { ...f, ejemplar_id: lista[0]?.id || '' }));
      })
      .catch((err) => toastError(`No se cargaron los ejemplares: ${err.message}`));
    return () => { vigente = false; };
  }, [formData.libro_id, enEdicion, setFormData, toastError]);

  const save = (e) => {
    e.preventDefault();
    const { fila, error } = filaPrestamo(formData, { usuarios, libros, hoy: hoyIso(), editando: Boolean(editId) });
    if (error) return toastError(error);
    if (!fila.ejemplar_id) return toastError('Ese libro no tiene ejemplares libres.');
    crud.guardar(() => guardar('prestamos', editId, fila, bibliotecaId).catch((err) => { throw new Error(mensajeCatalogo(err)); }), { creado: 'Préstamo registrado.', actualizado: 'Préstamo actualizado.' });
  };

  // Escaneo (spec 008 R13–R14): solo lee; cualquier escritura pasa por confirmación o por el formulario.
  const [escaneando, setEscaneando] = useState(false);
  const alEscanear = async (codigo) => {
    const inventario = leerInventario(codigo);
    if (!inventario) return toastError(`«${String(codigo).trim()}» no es un número de inventario.`);
    setEscaneando(true);
    try {
      const { ejemplar, prestamo } = await buscarPorInventario(bibliotecaId, inventario);
      const inv = formatoInventario(inventario);
      switch (accionEscaneo(ejemplar, prestamo)) {
        case 'inexistente':
          return toastError(`El inventario ${inv} no existe en esta biblioteca.`);
        case 'baja':
          return toastError(`El ejemplar ${inv} está dado de baja: no se presta.`);
        case 'devolver':
          return markReturned(prestamo, `${inv} · ${prestamo.libro_titulo} — prestado a ${prestamo.usuario_nombre}`);
        default:
          crud.abrirEdicion(null, { ...PRESTAMO_VACIO, libro_id: ejemplar.libro_id, ejemplar_id: ejemplar.id });
          return toastSuccess(`Ejemplar ${inv} disponible: elegí el usuario y la fecha.`);
      }
    } catch (err) {
      toastError(err.message);
    } finally {
      setEscaneando(false);
    }
  };

  const edit = (row) => crud.abrirEdicion(row.id, formPrestamo(row));

  const remove = (id) =>
    crud.confirmarY({ title: 'Eliminar préstamo', text: 'Se eliminará el registro de préstamo.', confirmText: 'Sí, eliminar' }, () => borrar('prestamos', id), 'Préstamo eliminado.');

  const markReturned = (row, detalle) =>
    crud.confirmarY(
      { title: 'Registrar devolución', text: `¿Confirmás la devolución de "${detalle || row.libro_titulo}"?`, confirmText: 'Registrar' },
      () => actualizar('prestamos', row.id, { estado: 'devuelto', fecha_devolucion_real: hoyIso() }),
      'Devolución registrada.',
    );

  const today = hoyIso();
  // Spec 009: mismo criterio que el Dashboard (no devuelto y con la fecha pasada).
  const [soloVencidos, setSoloVencidos] = useState(false);
  const esVencido = (p) => p.estado !== 'devuelto' && p.fecha_devolucion_esperada < today;
  const cantVencidos = prestamos.filter(esVencido).length;
  const visibles = soloVencidos ? prestamos.filter(esVencido).sort((a, b) => a.fecha_devolucion_esperada.localeCompare(b.fecha_devolucion_esperada)) : prestamos;

  return (
    <section className="space-y-6">
      <ModuleHeader title="Módulo de Préstamos" icon={BookOpen} color="blue" showForm={showForm} setShowForm={setShowForm} onOpen={scrollToForm} />
      <EscanerInventario onCodigo={alEscanear} ocupado={escaneando} toastError={toastError} />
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
            <Select
              required
              value={formData.ejemplar_id}
              onChange={campo('ejemplar_id')}
              aria-label="Ejemplar"
              options={[['', formData.libro_id ? 'Sin ejemplares libres' : 'Elegí un libro primero'], ...ejemplares.map((e) => [e.id, e.inventario == null ? 'Ejemplar actual' : `Inventario ${formatoInventario(e.inventario)}${e.estado_fisico && e.estado_fisico !== 'bueno' ? ` (${e.estado_fisico})` : ''}`])]}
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

      {cantVencidos > 0 && (
        <label className="inline-flex items-center gap-2 text-sm font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
          <input type="checkbox" checked={soloVencidos} onChange={(e) => setSoloVencidos(e.target.checked)} />
          Solo vencidos ({cantVencidos}), del más atrasado al menos
        </label>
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
            {visibles.map((p) => {
              const vencido = esVencido(p);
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
