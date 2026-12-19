import React from 'react';
import { Input, Select } from '../ui';
import { CLASES_CDU, GENEROS, NIVELES, TIPOS_MATERIAL, claseCdu, signaturaSugerida, textoSobre } from '../../services/catalogo';

// Chips para elegir varios valores de una lista (niveles, áreas).
function Chips({ opciones, valores, onChange, disabled }) {
  const alternar = (v) => onChange(valores.includes(v) ? valores.filter((x) => x !== v) : [...valores, v]);
  return (
    <div className="flex flex-wrap gap-2">
      {opciones.map(([v, etiqueta]) => {
        const activo = valores.includes(v);
        return (
          <button
            key={v}
            type="button"
            disabled={disabled}
            onClick={() => alternar(v)}
            aria-pressed={activo}
            className={`px-3 py-1 rounded-full text-sm border transition-all disabled:opacity-60 ${activo ? 'bg-primario-600 text-white border-primario-600' : 'bg-white text-gray-700 border-gray-300 hover:border-primario-400'}`}
          >
            {etiqueta}
          </button>
        );
      })}
    </div>
  );
}

// Clasificación escolar de la obra (spec 008 R6–R10). `editable` = puede tocar la obra (R18).
export function FichaClasificacion({ formData, setFormData, campo, areas, materias, editable, conSignatura = true }) {
  const set = (clave) => (valor) => setFormData((f) => ({ ...f, [clave]: valor }));
  const clase = claseCdu(formData.cdu_clase);
  return (
    <fieldset className="border-2 border-primario-100 rounded-xl p-4 space-y-4">
      <legend className="px-2 font-bold text-gray-700">Clasificación</legend>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="flex items-center gap-2">
          <span className="w-4 h-10 rounded shrink-0 border" style={{ backgroundColor: clase?.color || 'transparent' }} aria-hidden />
          <Select
            value={formData.cdu_clase}
            onChange={campo('cdu_clase')}
            disabled={!editable}
            className="w-full"
            options={[['', 'Clase CDU…'], ...CLASES_CDU.map((c) => [c.codigo, `${c.codigo} · ${c.nombre}`])]}
          />
        </div>
        <Input value={formData.cdu} onChange={campo('cdu')} disabled={!editable} placeholder="Número CDU (ej. 82-1)" />
        <Select value={formData.tipo_material} onChange={campo('tipo_material')} disabled={!editable} options={TIPOS_MATERIAL} />
        <Select value={formData.genero} onChange={campo('genero')} disabled={!editable} options={[['', 'Género (opcional)'], ...GENEROS]} />
        <Input
          value={formData.materias}
          onChange={campo('materias')}
          disabled={!editable}
          list="materias-catalogo"
          placeholder="Materias, separadas por coma"
          className="md:col-span-2"
        />
        <datalist id="materias-catalogo">{materias.map((m) => <option key={m} value={m} />)}</datalist>
      </div>
      <div className="space-y-1">
        <p className="text-sm font-semibold text-gray-600">Nivel</p>
        <Chips opciones={NIVELES} valores={formData.niveles} onChange={set('niveles')} disabled={!editable} />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-semibold text-gray-600">Áreas</p>
        <Chips opciones={areas.map((a) => [a, a])} valores={formData.areas} onChange={set('areas')} disabled={!editable} />
      </div>
      {conSignatura && <div className="flex flex-wrap items-center gap-3">
        <Input value={formData.signatura} onChange={campo('signatura')} placeholder={`Signatura: ${signaturaSugerida(formData) || '—'}`} />
        {clase && (
          <span className="px-3 py-2 rounded-lg font-mono font-bold" style={{ backgroundColor: clase.color, color: textoSobre(clase.color) }}>
            {formData.signatura || signaturaSugerida(formData)}
          </span>
        )}
        <span className="text-xs text-gray-500">Vacía = se calcula sola (CDU + autor + título).</span>
      </div>}
    </fieldset>
  );
}
