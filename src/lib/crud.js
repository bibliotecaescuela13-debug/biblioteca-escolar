// Núcleo de useCrud (spec 004), sin React para poder testearlo: ejecuta una escritura,
// avisa el resultado y recarga solo si salió bien. Devuelve true/false.
export async function ejecutarAccion(accion, mensajeExito, { toastSuccess, toastError, onReload }) {
  try {
    await accion();
  } catch (error) {
    toastError(error?.message || 'Error desconocido.');
    return false;
  }
  toastSuccess(mensajeExito);
  if (onReload) await onReload();
  return true;
}
