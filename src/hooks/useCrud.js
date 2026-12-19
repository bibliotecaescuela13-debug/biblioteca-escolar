import { useState } from 'react';
import { ejecutarAccion } from '../lib/crud';
import { useEditFormScroll } from './useEditFormScroll';

// Estado y acciones comunes de una pantalla de alta/edición/baja (spec 004 T2).
// Cada módulo arma su fila (stock, fechas, desnormalizados) y le pasa a useCrud la escritura.
export function useCrud({ vacio, onReload, toastSuccess, toastError, confirmAction }) {
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [formData, setFormData] = useState(vacio);
  const { formRef, scrollToForm } = useEditFormScroll();
  const avisos = { toastSuccess, toastError, onReload };

  const campo = (clave) => (e) => setFormData((f) => ({ ...f, [clave]: e.target.value }));

  const abrirEdicion = (id, datos) => {
    setEditId(id);
    setFormData(datos);
    setShowForm(true);
    setTimeout(scrollToForm, 20);
  };

  const cerrar = () => {
    setEditId(null);
    setFormData(vacio);
    setShowForm(false);
  };

  const ejecutar = (accion, mensaje) => ejecutarAccion(accion, mensaje, avisos);

  // Guarda y, si salió bien, cierra el formulario. Mensajes: { creado, actualizado }.
  const guardar = async (accion, { creado, actualizado }) => {
    const ok = await ejecutar(accion, editId ? actualizado : creado);
    if (ok) cerrar();
    return ok;
  };

  // Pide confirmación antes de una acción destructiva o importante.
  const confirmarY = async (confirmacion, accion, mensaje) =>
    (await confirmAction(confirmacion)) ? ejecutar(accion, mensaje) : false;

  return { showForm, setShowForm, editId, formData, setFormData, campo, formRef, scrollToForm, abrirEdicion, cerrar, guardar, confirmarY, ejecutar };
}
