import React, { useState } from 'react';
import { Seccion, boton, campo } from './Seccion';
import { tarifaVigente } from '../../services/configuracion';

const COMBOS = [
  ['blanco_negro', 'docente', 'B/N · docente'],
  ['blanco_negro', 'comunidad', 'B/N · comunidad'],
  ['color', 'docente', 'Color · docente'],
  ['color', 'comunidad', 'Color · comunidad'],
];
const hoy = () => new Date().toISOString().slice(0, 10);
const pesos = (n) => `$${Number(n).toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

// R17: un precio nuevo no reemplaza al anterior: rige desde su fecha (lo ya cobrado no cambia).
// R20b: tope de deuda de los docentes (vacío = sin límite; 0 = todo se paga en el momento).
export function SeccionCobro({ tarifas, tope, onGuardar, onTope, toastError }) {
  const [precio, setPrecio] = useState({ combo: 0, valor: '', desde: hoy() });
  const [sinLimite, setSinLimite] = useState(tope === null);
  const [monto, setMonto] = useState(tope ?? 0);

  const nuevaTarifa = (e) => {
    e.preventDefault();
    const valor = Number(precio.valor);
    if (precio.valor === '' || !(valor >= 0)) return toastError('Poné un precio válido.');
    const [tipo_impresion, tipo_usuario] = COMBOS[precio.combo];
    onGuardar('tarifas', null, { tipo_impresion, tipo_usuario, precio: valor, vigente_desde: precio.desde })
      .then((ok) => ok && setPrecio({ ...precio, valor: '' }));
  };

  const guardarTope = (e) => {
    e.preventDefault();
    if (!sinLimite && !(Number(monto) >= 0)) return toastError('Poné un monto válido.');
    onTope(sinLimite ? null : Number(monto));
  };

  return (
    <Seccion titulo="Impresión: precios y deuda" ayuda="Cada precio rige desde su fecha. Las impresiones ya registradas conservan el precio con que se cobraron.">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {COMBOS.map(([ti, tu, etiqueta]) => {
          const t = tarifaVigente(tarifas, ti, tu, hoy());
          return (
            <div key={etiqueta} className="bg-primario-50 rounded-lg p-3 text-center">
              <p className="text-xs text-gray-600">{etiqueta}</p>
              <p className="text-xl font-bold text-primario-900">{t ? pesos(t.precio) : 'sin precio'}</p>
              {t && <p className="text-xs text-gray-500">desde {t.vigente_desde}</p>}
            </div>
          );
        })}
      </div>
      {tarifas.length === 0 && <p className="text-sm text-gray-600">Sin precios cargados solo se pueden registrar impresiones sin cargo.</p>}
      <form onSubmit={nuevaTarifa} className="flex flex-wrap items-end gap-2">
        <select aria-label="Tipo de impresión y usuario" className={campo} value={precio.combo} onChange={(e) => setPrecio({ ...precio, combo: Number(e.target.value) })}>
          {COMBOS.map(([, , etiqueta], i) => <option key={etiqueta} value={i}>{etiqueta}</option>)}
        </select>
        <input type="number" min="0" step="0.01" placeholder="Precio por copia" aria-label="Precio por copia" className={`${campo} w-36`} value={precio.valor} onChange={(e) => setPrecio({ ...precio, valor: e.target.value })} />
        <label className="text-sm">desde <input type="date" className={campo} value={precio.desde} onChange={(e) => setPrecio({ ...precio, desde: e.target.value })} /></label>
        <button className={boton}>Fijar precio</button>
      </form>

      <form onSubmit={guardarTope} className="flex flex-wrap items-center gap-3 border-t pt-4">
        <span className="font-semibold text-gray-800">Deuda máxima por docente:</span>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={sinLimite} onChange={(e) => setSinLimite(e.target.checked)} /> sin límite</label>
        {!sinLimite && (
          <input type="number" min="0" step="1" aria-label="Tope de deuda" className={`${campo} w-32`} value={monto} onChange={(e) => setMonto(e.target.value)} />
        )}
        <button className={boton}>Guardar</button>
        {!sinLimite && Number(monto) === 0 && <span className="text-sm text-gray-600">Con $0, todos pagan en el momento.</span>}
      </form>
    </Seccion>
  );
}
