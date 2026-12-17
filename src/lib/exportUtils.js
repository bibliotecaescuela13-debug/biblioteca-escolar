// Utilidades para exportar e importar CSV (spec 002).

// Caracteres con los que Excel/Sheets interpretan una celda como fórmula.
const FORMULA_PREFIX = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",;\r\n]/;

export const USUARIO_COLUMNS = ['nombre', 'tipo', 'identificacion', 'grado', 'seccion', 'telefono', 'email'];
export const USUARIO_TIPOS = ['docente', 'padre', 'estudiante'];

// Neutraliza fórmulas y entrecomilla según RFC 4180.
export const escapeCsvValue = (value) => {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (FORMULA_PREFIX.test(text)) text = `'${text}`;
  if (NEEDS_QUOTES.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
};

export const toCsvString = (data) => {
  const headers = Object.keys(data[0]);
  return [
    headers.map(escapeCsvValue).join(','),
    ...data.map((row) => headers.map((h) => escapeCsvValue(row[h])).join(',')),
  ].join('\r\n');
};

const downloadCsv = (csvContent, filename) => {
  const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

// Devuelve false si no hay datos; el llamador decide cómo avisar (toast).
export const exportToCSV = (data, filename) => {
  if (!data || data.length === 0) return false;
  downloadCsv(toCsvString(data), filename);
  return true;
};

// Excel en configuración regional española suele guardar con ';'.
const detectDelimiter = (text) => {
  const firstLine = text.split(/\r?\n/, 1)[0] || '';
  return (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';
};

// Parser RFC 4180: comillas, comillas escapadas ("") y saltos de línea dentro de campos.
export const parseCSVRows = (csvText) => {
  const text = csvText.replace(/^\ufeff/, '');
  const delimiter = detectDelimiter(text);
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === delimiter) {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }

  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((v) => v.trim() !== ''));
};

// Convierte el CSV en objetos usando la primera fila como encabezados (en minúsculas).
export const parseCSV = (csvText) => {
  const [headerRow, ...body] = parseCSVRows(csvText);
  if (!headerRow) return [];
  const headers = headerRow.map((h) => h.trim().toLowerCase());
  return body.map((values) =>
    Object.fromEntries(headers.map((h, i) => [h, (values[i] ?? '').trim()]))
  );
};

// Valida una fila de usuario. Devuelve { row } limpia (solo columnas conocidas) o { error }.
// `line` es el número de fila del archivo (el encabezado es la fila 1).
export const validateUsuarioRow = (raw, line) => {
  const row = {};
  for (const col of USUARIO_COLUMNS) {
    const value = (raw[col] ?? '').trim();
    row[col] = value === '' ? null : value;
  }

  if (!row.nombre) return { error: `fila ${line}: falta el nombre` };

  row.tipo = (row.tipo || '').toLowerCase();
  if (!USUARIO_TIPOS.includes(row.tipo)) {
    return { error: `fila ${line}: tipo inválido "${raw.tipo ?? ''}" (use ${USUARIO_TIPOS.join(', ')})` };
  }

  return { row };
};

// Todo o nada: si alguna fila es inválida, no se devuelve ninguna para insertar.
export const parseUsuariosCSV = (csvText) => {
  const records = parseCSV(csvText);
  const rows = [];
  const errors = [];
  records.forEach((raw, index) => {
    const result = validateUsuarioRow(raw, index + 2);
    if (result.error) errors.push(result.error);
    else rows.push(result.row);
  });
  return errors.length ? { rows: [], errors } : { rows, errors };
};

export const downloadExcelTemplate = (type = 'usuarios') => {
  if (type !== 'usuarios') return;
  const example = {
    nombre: 'Ejemplo Usuario',
    tipo: 'docente',
    identificacion: '12345678',
    grado: '',
    seccion: '',
    telefono: '555-1234',
    email: 'ejemplo@email.com',
  };
  downloadCsv(toCsvString([example]), 'plantilla-usuarios');
};
