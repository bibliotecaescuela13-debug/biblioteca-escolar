import React, { useEffect, useState } from 'react';
import { Loader2, Settings } from 'lucide-react';
import { SeccionAnios } from '../components/configuracion/SeccionAnios';
import { SeccionHorarios } from '../components/configuracion/SeccionHorarios';
import { SeccionLista } from '../components/configuracion/SeccionLista';
import { SeccionCobro } from '../components/configuracion/SeccionCobro';
import { borrarFila, cargarConfiguracion, deudaPendiente, fijarTope, guardarFila, mensajeDeError } from '../services/configuracion';

// Configuración de servicios de la biblioteca (spec 007, T6).
export function ModuloConfiguracion({ bibliotecaId, toastSuccess, toastError, confirmAction }) {
  const [datos, setDatos] = useState(null);

  const cargar = async () => {
    try {
      setDatos(await cargarConfiguracion(bibliotecaId));
    } catch (e) {
      toastError(`Error cargando la configuración: ${mensajeDeError(e)}`);
    }
  };

  useEffect(() => {
    cargar();
  }, [bibliotecaId]);

  // Devuelve true si guardó (los formularios se limpian solo en ese caso).
  const guardar = async (tabla, id, fila) => {
    try {
      await guardarFila(tabla, id, fila, bibliotecaId);
      toastSuccess('Guardado.');
      await cargar();
      return true;
    } catch (e) {
      toastError(mensajeDeError(e));
      return false;
    }
  };

  const borrar = async (tabla, fila, descripcion) => {
    const ok = await confirmAction({ title: 'Borrar', text: `Se borrará ${descripcion}.`, confirmText: 'Sí, borrar' });
    if (!ok) return;
    try {
      await borrarFila(tabla, fila.id);
      toastSuccess('Borrado.');
      await cargar();
    } catch (e) {
      toastError(mensajeDeError(e));
    }
  };

  const cerrarAnio = async (anio) => {
    let aviso = '';
    try {
      const deuda = await deudaPendiente(bibliotecaId);
      if (deuda.personas > 0) {
        aviso = ` Hay ${deuda.personas} persona(s) con deuda ($${deuda.total}): la deuda sigue vigente y se cobra en el año nuevo.`;
      }
    } catch (e) {
      toastError(mensajeDeError(e));
      return;
    }
    const ok = await confirmAction({
      title: `Cerrar año ${anio.anio}`,
      text: `No se podrá modificar nada de ${anio.anio} (grupos, reservas, impresiones, pagos).${aviso}`,
      confirmText: 'Sí, cerrar',
    });
    if (ok) await guardar('anios_lectivos', anio.id, { estado: 'cerrado' });
  };

  const tope = async (valor) => {
    try {
      await fijarTope(bibliotecaId, valor);
      toastSuccess(valor === null ? 'Deuda sin límite.' : `Tope: $${valor}.`);
      await cargar();
    } catch (e) {
      toastError(mensajeDeError(e));
    }
  };

  if (!datos) {
    return (
      <div className="flex items-center gap-2 text-primario-800">
        <Loader2 className="w-5 h-5 animate-spin" /> Cargando configuración…
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <h2 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
        <Settings className="w-8 h-8 text-primario-600" /> Configuración de servicios
      </h2>
      {/* key: al cambiar el año abierto, el formulario arranca con sus fechas */}
      <SeccionAnios
        key={datos.anios_lectivos.map((a) => a.id + a.estado).join()}
        anios={datos.anios_lectivos}
        onGuardar={guardar}
        onCerrar={cerrarAnio}
        toastError={toastError}
      />
      <SeccionHorarios turnos={datos.turnos} franjas={datos.franjas_horarias} onGuardar={guardar} onBorrar={borrar} toastError={toastError} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SeccionLista titulo="Espacios" ayuda="Lugares que se reservan." tabla="espacios" filas={datos.espacios} ejemplo="Ej.: Patio cubierto" onGuardar={guardar} onBorrar={borrar} />
        <SeccionLista titulo="Servicios" ayuda="Qué se hace en cada uso." tabla="servicios" filas={datos.servicios} ejemplo="Ej.: Narración" onGuardar={guardar} onBorrar={borrar} />
      </div>
      <SeccionCobro key={String(datos.tope)} tarifas={datos.tarifas} tope={datos.tope} onGuardar={guardar} onTope={tope} toastError={toastError} />
    </section>
  );
}
