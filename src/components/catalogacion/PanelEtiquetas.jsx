import React, { useState } from 'react';
import { Printer, Search } from 'lucide-react';
import { Input, Select } from '../ui';
import { CodigoBarras } from '../etiquetas/CodigoBarras';
import { claseCdu, ejemplaresParaEtiquetas, formatoInventario, signaturaSugerida, textoSobre } from '../../services/catalogo';

// Medidas en mm sobre A4 con 10 mm de margen (190 mm útiles). Lomo: 5 × 38 mm; código: 4 × 47,5 mm.
const TIPOS = [['ambas', 'Lomo y código de barras'], ['lomo', 'Solo lomo'], ['codigo', 'Solo código de barras']];

const signaturaDe = (e) => e.libros?.signatura || signaturaSugerida({ ...e.libros?.obras, autor: e.libros?.autor, titulo: e.libros?.titulo });

// Etiqueta de lomo: franja del color de la clase y la signatura, una parte por renglón.
function EtiquetaLomo({ ejemplar }) {
  const clase = claseCdu(ejemplar.libros?.obras?.cdu_clase);
  const partes = signaturaDe(ejemplar).split(' ').filter(Boolean);
  return (
    <div className="border border-gray-300 overflow-hidden flex flex-col" style={{ width: '38mm', height: '21mm' }}>
      <div className="text-center text-[7pt] font-bold" style={{ height: '5mm', backgroundColor: clase?.color || '#e5e7eb', color: textoSobre(clase?.color || '#e5e7eb') }}>
        {clase?.codigo || ''}
      </div>
      <div className="flex-1 flex flex-col items-center justify-center font-mono font-bold leading-tight text-[9pt] text-black">
        {partes.map((p, i) => <span key={i}>{p}</span>)}
      </div>
    </div>
  );
}

// Etiqueta de código de barras: biblioteca, título corto, barras e inventario legible.
function EtiquetaCodigo({ ejemplar, biblioteca }) {
  const inv = formatoInventario(ejemplar.inventario);
  return (
    <div className="border border-gray-300 overflow-hidden flex flex-col justify-between px-[2mm] py-[1mm] text-black" style={{ width: '47.5mm', height: '27mm' }}>
      <p className="text-[6pt] truncate">{biblioteca}</p>
      <p className="text-[7pt] font-semibold truncate">{ejemplar.libros?.titulo}</p>
      <CodigoBarras texto={inv} alto={12} />
      <p className="text-center font-mono text-[8pt] tracking-widest">{inv}</p>
    </div>
  );
}

export function PanelEtiquetas({ bibliotecaId, biblioteca, libros, toastError }) {
  const [filtro, setFiltro] = useState({ desde: '', libroId: '', tipo: 'ambas' });
  const [ejemplares, setEjemplares] = useState([]);
  const [elegidos, setElegidos] = useState(new Set());
  const [buscado, setBuscado] = useState(false);
  const set = (k) => (e) => setFiltro((f) => ({ ...f, [k]: e.target.value }));

  const buscar = async () => {
    if (!filtro.desde && !filtro.libroId) return toastError('Elegí una fecha de ingreso o un libro.');
    try {
      const lista = await ejemplaresParaEtiquetas(bibliotecaId, filtro);
      setEjemplares(lista);
      setElegidos(new Set(lista.map((e) => e.id)));
      setBuscado(true);
    } catch (err) {
      toastError(err.message);
    }
  };

  const alternar = (id) => setElegidos((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });

  const aImprimir = ejemplares.filter((e) => elegidos.has(e.id));
  const conLomo = filtro.tipo !== 'codigo';
  const conCodigo = filtro.tipo !== 'lomo';

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl shadow-xl p-6 space-y-4 border-l-8 border-primario-500">
        <p className="text-gray-600 text-sm">Etiquetas en hoja A4: lomo (signatura y color de la clase) y código de barras del inventario, para pegar en el ejemplar.</p>
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm text-gray-700 flex items-center gap-2">Ingresados desde
            <Input type="date" value={filtro.desde} onChange={set('desde')} />
          </label>
          <Select value={filtro.libroId} onChange={set('libroId')} options={[['', 'o de un libro…'], ...libros.map((l) => [l.id, l.titulo])]} className="max-w-xs" />
          <Select value={filtro.tipo} onChange={set('tipo')} options={TIPOS} />
          <button type="button" onClick={buscar} className="inline-flex items-center gap-1 px-4 py-3 rounded-xl bg-primario-600 hover:bg-primario-700 text-white font-semibold">
            <Search className="w-4 h-4" /> Buscar ejemplares
          </button>
          <button type="button" onClick={() => window.print()} disabled={!aImprimir.length} className="inline-flex items-center gap-1 px-4 py-3 rounded-xl bg-secundario-600 hover:bg-secundario-700 text-white font-semibold disabled:opacity-50">
            <Printer className="w-4 h-4" /> Imprimir {aImprimir.length || ''}
          </button>
        </div>
        {buscado && !ejemplares.length && <p className="text-gray-500">No hay ejemplares (sin baja) con ese criterio.</p>}
        {ejemplares.length > 0 && (
          <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
            {ejemplares.map((e) => (
              <label key={e.id} className="text-sm flex items-center gap-1 border rounded-lg px-2 py-1">
                <input type="checkbox" checked={elegidos.has(e.id)} onChange={() => alternar(e.id)} />
                <span className="font-mono">{formatoInventario(e.inventario)}</span> {e.libros?.titulo}
              </label>
            ))}
          </div>
        )}
      </div>

      {aImprimir.length > 0 && (
        <div className="bg-white shadow-xl p-[10mm] overflow-x-auto">
          <div className="zona-impresion space-y-[4mm]">
            {conLomo && <div className="flex flex-wrap" style={{ width: '190mm' }}>{aImprimir.map((e) => <EtiquetaLomo key={e.id} ejemplar={e} />)}</div>}
            {conCodigo && <div className="flex flex-wrap" style={{ width: '190mm' }}>{aImprimir.map((e) => <EtiquetaCodigo key={e.id} ejemplar={e} biblioteca={biblioteca} />)}</div>}
          </div>
        </div>
      )}
    </div>
  );
}
