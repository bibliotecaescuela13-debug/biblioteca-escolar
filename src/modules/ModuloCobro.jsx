import React, { useEffect, useState } from 'react';
import { Loader2, Wallet } from 'lucide-react';
import { Anular } from '../components/cobro/Anular';
import { FormImpresion } from '../components/cobro/FormImpresion';
import { FormPago } from '../components/cobro/FormPago';
import { botonSecundario } from '../components/configuracion/Seccion';
import {
  MEDIOS, TIPOS_IMPRESION, anularImpresion, anularPago, cargarCobro, cargarMovimientos,
  pesos, registrarImpresion, registrarPago, resumenAnio,
} from '../services/impresiones';
import { mensajeDeError } from '../services/configuracion';

const Tarjeta = ({ titulo, valor }) => (
  <div className="bg-white rounded-xl shadow p-3">
    <p className="text-xs text-gray-500">{titulo}</p>
    <p className="text-lg font-bold text-primario-900">{valor}</p>
  </div>
);

function formaDe(i) {
  if (i.sin_cargo) return `Sin cargo: ${i.motivo_sin_cargo}`;
  return i.a_cuenta ? 'A cuenta' : 'Pagó en el momento';
}

// Impresión con cobro y cuenta corriente (spec 007, T9 — R16 a R20b).
export function ModuloCobro({ bibliotecaId, toastSuccess, toastError }) {
  const [datos, setDatos] = useState(null);
  const [mov, setMov] = useState({ impresiones: [], pagos: [] });
  const [pagando, setPagando] = useState(null);

  const recargar = async () => {
    try {
      const d = await cargarCobro(bibliotecaId);
      setDatos(d);
      if (d.anio) setMov(await cargarMovimientos(bibliotecaId, d.anio.id));
    } catch (e) {
      toastError(`Error cargando impresiones: ${mensajeDeError(e)}`);
    }
  };
  useEffect(() => { recargar(); }, [bibliotecaId]);

  if (!datos) return <div className="flex justify-center p-10"><Loader2 className="animate-spin text-primario-600" /></div>;
  if (!datos.anio) {
    return (
      <div className="bg-white rounded-xl shadow p-6 text-primario-900">
        No hay un año lectivo abierto. Abrilo en <strong>Configuración</strong> para registrar impresiones.
      </div>
    );
  }

  const nombre = (id) => datos.usuarios.find((u) => u.id === id)?.nombre || '—';
  const deudores = datos.saldos.filter((s) => Number(s.saldo) !== 0).sort((a, b) => b.saldo - a.saldo);
  const r = resumenAnio(mov.impresiones, mov.pagos);

  const accion = async (fn, ok) => {
    try {
      await fn();
      toastSuccess(ok);
      await recargar();
      return true;
    } catch (e) {
      toastError(mensajeDeError(e));
      return false;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Wallet className="text-primario-700" />
        <h2 className="text-2xl font-bold text-primario-900">Impresión y cobro {datos.anio.anio}</h2>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Tarjeta titulo="Copias del año" valor={r.copias} />
        <Tarjeta titulo="Cobrado en el momento" valor={pesos(r.enElMomento)} />
        <Tarjeta titulo="Cargado a cuenta" valor={pesos(r.aCuenta)} />
        <Tarjeta titulo="Pagos de cuenta" valor={pesos(r.pagos)} />
        <Tarjeta titulo="Copias sin cargo" valor={r.sinCargo} />
      </div>

      <FormImpresion
        datos={datos}
        toastError={toastError}
        onGuardar={(form) => accion(() => registrarImpresion(form, bibliotecaId, datos.anio.id), 'Impresión registrada.')}
      />

      <section className="bg-white rounded-xl shadow p-4 space-y-3">
        <h3 className="font-bold text-primario-900">Cuenta corriente</h3>
        <p className="text-xs text-gray-500">
          Saldo acumulado de cada docente, sin corte anual.
          {datos.tope == null ? ' Sin tope de deuda.' : ` Tope de deuda: ${pesos(datos.tope)}.`}
        </p>
        {deudores.length === 0 ? <p className="text-sm text-gray-600">Nadie tiene saldo pendiente.</p> : (
          <ul className="divide-y">
            {deudores.map((s) => (
              <li key={s.usuario_id} className="py-2 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm">{s.nombre}</span>
                  <span className="flex items-center gap-3">
                    {Number(s.saldo) > 0 ? (
                      <>
                        <strong className="text-red-700">{pesos(s.saldo)}</strong>
                        <button type="button" className={botonSecundario} onClick={() => setPagando(s)}>Registrar pago</button>
                      </>
                    ) : <strong className="text-green-700">A favor {pesos(-s.saldo)}</strong>}
                  </span>
                </div>
                {pagando?.usuario_id === s.usuario_id && (
                  <FormPago
                    persona={s}
                    toastError={toastError}
                    onCerrar={() => setPagando(null)}
                    onGuardar={async (form) => {
                      if (await accion(() => registrarPago(form, bibliotecaId, datos.anio.id), 'Pago registrado.')) setPagando(null);
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="bg-white rounded-xl shadow p-4 space-y-2 overflow-x-auto">
        <h3 className="font-bold text-primario-900">Impresiones del año</h3>
        {mov.impresiones.length === 0 ? <p className="text-sm text-gray-600">Todavía no hay impresiones.</p> : (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-gray-500">
              <th className="py-1">Fecha</th><th>Persona</th><th>Copias</th><th>Tipo</th><th>Forma</th><th className="text-right">Importe</th><th />
            </tr></thead>
            <tbody>
              {mov.impresiones.map((i) => (
                <tr key={i.id} className={`border-t ${i.anulada ? 'text-gray-400 line-through' : ''}`}>
                  <td className="py-1">{i.fecha}</td>
                  <td>{nombre(i.usuario_id)}</td>
                  <td>{i.copias}</td>
                  <td>{TIPOS_IMPRESION[i.tipo_impresion]}</td>
                  <td>{formaDe(i)}</td>
                  <td className="text-right">{pesos(i.importe)}</td>
                  <td className="text-right">
                    {i.anulada
                      ? <span className="text-xs" title={i.motivo_anulacion}>Anulada</span>
                      : <Anular toastError={toastError} onAnular={(m) => accion(() => anularImpresion(i.id, m), 'Impresión anulada.')} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="bg-white rounded-xl shadow p-4 space-y-2 overflow-x-auto">
        <h3 className="font-bold text-primario-900">Pagos del año</h3>
        {mov.pagos.length === 0 ? <p className="text-sm text-gray-600">Todavía no hay pagos.</p> : (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-gray-500">
              <th className="py-1">Fecha</th><th>Persona</th><th>Medio</th><th className="text-right">Importe</th><th />
            </tr></thead>
            <tbody>
              {mov.pagos.map((p) => (
                <tr key={p.id} className={`border-t ${p.anulado ? 'text-gray-400 line-through' : ''}`}>
                  <td className="py-1">{p.fecha}</td>
                  <td>{nombre(p.usuario_id)}</td>
                  <td>{MEDIOS[p.medio]}</td>
                  <td className="text-right">{pesos(p.importe)}</td>
                  <td className="text-right">
                    {p.anulado
                      ? <span className="text-xs" title={p.motivo_anulacion}>Anulado</span>
                      : <Anular toastError={toastError} onAnular={(m) => accion(() => anularPago(p.id, m), 'Pago anulado.')} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
