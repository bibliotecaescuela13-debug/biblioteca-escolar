import React, { useRef, useState } from 'react';
import { ScanLine, Check, Loader2 } from 'lucide-react';
import { Input, Select } from '../ui';
import { buscarObras } from '../../services/obras';
import { fetchBookCandidates } from '../../services/bookLookup';
import { PROCEDENCIAS, agregarEjemplares, crearLibro, formatoInventario, signaturaSugerida } from '../../services/catalogo';
import { libroPorIsbn } from '../../services/inventario';

// Ingreso en serie (spec 008 R15): escanear el ISBN, revisar lo encontrado y confirmar con Enter.
// Si el libro ya está en la biblioteca, suma un ejemplar; si no, lo da de alta con un ejemplar.
export function PanelIngresoSerie({ bibliotecaId, libros, lotes, onReload, toastError }) {
  const [origen, setOrigen] = useState({ lote: '', procedencia: 'compra' });
  const [isbn, setIsbn] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [candidato, setCandidato] = useState(null); // { existente } | { datos, obraId }
  const [ingresados, setIngresados] = useState([]);
  const input = useRef(null);

  const volver = () => {
    setCandidato(null);
    setIsbn('');
    setTimeout(() => input.current?.focus(), 0);
  };

  const buscar = async (e) => {
    e.preventDefault();
    const t = isbn.trim();
    if (!t) return;
    const existente = libroPorIsbn(libros, t);
    if (existente) return setCandidato({ existente });
    setBuscando(true);
    try {
      const [obra] = await buscarObras(t);
      if (obra) return setCandidato({ datos: obra, obraId: obra.id });
      const [enInternet] = await fetchBookCandidates(t).catch(() => []);
      setCandidato({ datos: enInternet || { titulo: '', autor: '', isbn: t }, obraId: null });
    } catch (err) {
      toastError(err.message);
    } finally {
      setBuscando(false);
    }
  };

  const confirmar = async () => {
    try {
      let libro = candidato.existente;
      if (!libro) {
        const d = candidato.datos;
        if (!d.titulo?.trim()) return toastError('Completá el título.');
        const creado = await crearLibro({
          titulo: d.titulo.trim(), autor: d.autor || null, isbn: d.isbn || isbn.trim(), categoria: d.categoria || null,
          portada_url: d.portada_url || null, signatura: signaturaSugerida(d) || null,
          ...(candidato.obraId ? { obra_id: candidato.obraId } : {}),
        }, bibliotecaId);
        libro = { id: creado.id, titulo: d.titulo };
      }
      const [inventario] = await agregarEjemplares(libro.id, 1, origen.procedencia, null, origen.lote || null);
      setIngresados((l) => [{ inventario, titulo: libro.titulo, nuevo: !candidato.existente }, ...l]);
      onReload();
      volver();
    } catch (err) {
      toastError(err.message);
    }
  };

  const cambiarDato = (k) => (e) => setCandidato((c) => ({ ...c, datos: { ...c.datos, [k]: e.target.value } }));

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl shadow-xl p-6 space-y-4 border-l-8 border-primario-500">
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-sm font-semibold text-gray-700">Ingresan como:</span>
          <Select value={origen.lote} onChange={(e) => setOrigen((o) => ({ ...o, lote: e.target.value }))} options={[['', 'Sin lote'], ...lotes.map((l) => [l.id, `Lote: ${l.donante} (${l.fecha})`])]} />
          {!origen.lote && (
            <Select value={origen.procedencia} onChange={(e) => setOrigen((o) => ({ ...o, procedencia: e.target.value }))} options={PROCEDENCIAS.filter(([v]) => v !== 'desconocida')} />
          )}
        </div>
        <form onSubmit={buscar} className="flex flex-wrap gap-2 items-center">
          <ScanLine className="w-6 h-6 text-primario-600" aria-hidden />
          <input
            ref={input}
            autoFocus
            value={isbn}
            onChange={(e) => setIsbn(e.target.value)}
            disabled={Boolean(candidato)}
            placeholder="Escaneá el ISBN (código de barras de la contratapa) y Enter"
            aria-label="ISBN"
            className="flex-1 min-w-[16rem] px-4 py-3 border-2 border-primario-300 rounded-xl font-mono disabled:bg-gray-100"
          />
          {buscando && <Loader2 className="w-5 h-5 animate-spin text-primario-600" />}
        </form>

        {candidato && (
          <div className="border-2 border-primario-200 rounded-xl p-4 space-y-3">
            {candidato.existente ? (
              <p>Ya está en la biblioteca: <strong>{candidato.existente.titulo}</strong> ({candidato.existente.cantidad_total ?? 0} ejemplares). Se suma uno.</p>
            ) : (
              <>
                <p className="text-sm text-gray-600">
                  {candidato.obraId ? 'Encontrado en el catálogo compartido.' : candidato.datos.titulo ? 'Encontrado en internet: revisalo.' : 'No se encontró: completá los datos.'}
                </p>
                <div className="grid md:grid-cols-2 gap-2">
                  <Input value={candidato.datos.titulo || ''} onChange={cambiarDato('titulo')} disabled={Boolean(candidato.obraId)} placeholder="Título" aria-label="Título" />
                  <Input value={candidato.datos.autor || ''} onChange={cambiarDato('autor')} disabled={Boolean(candidato.obraId)} placeholder="Autor" aria-label="Autor" />
                </div>
              </>
            )}
            <div className="flex gap-2">
              <button type="button" autoFocus={Boolean(candidato.existente || candidato.obraId)} onClick={confirmar} className="inline-flex items-center gap-1 px-4 py-3 rounded-xl bg-primario-600 hover:bg-primario-700 text-white font-semibold">
                <Check className="w-4 h-4" /> Confirmar ingreso
              </button>
              <button type="button" onClick={volver} className="px-4 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 font-semibold">Cancelar</button>
            </div>
          </div>
        )}
      </div>

      {ingresados.length > 0 && (
        <div className="bg-white rounded-2xl shadow-xl p-6 space-y-2">
          <h3 className="font-bold text-gray-800">Ingresados en esta tanda: {ingresados.length}</h3>
          <p className="text-xs text-gray-500">Para las etiquetas: pestaña Etiquetas → ingresados desde hoy.</p>
          <ul className="text-sm space-y-1">
            {ingresados.map((i) => (
              <li key={i.inventario}><span className="font-mono font-bold">{formatoInventario(i.inventario)}</span> · {i.titulo}{i.nuevo ? ' (alta nueva)' : ''}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
