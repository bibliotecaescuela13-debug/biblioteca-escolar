// Fechas locales en formato ISO (YYYY-MM-DD) sin pasar por UTC.
// toISOString() usa UTC: en Argentina (UTC−3) después de las 21 h devuelve el día siguiente.

const dos = (n) => String(n).padStart(2, '0');

export const aIso = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
export const hoyIso = () => aIso(new Date());

// Mediodía local: evita saltos de día por cambios de horario.
export const deIso = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

export const sumarDias = (iso, n) => {
  const d = deIso(iso);
  d.setDate(d.getDate() + n);
  return aIso(d);
};

// Lunes de la semana de la fecha.
export const lunesDe = (iso) => {
  const dia = deIso(iso).getDay(); // 0 = domingo
  return sumarDias(iso, dia === 0 ? -6 : 1 - dia);
};

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const etiquetaDia = (iso) => {
  const d = deIso(iso);
  return `${DIAS[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
};

export const hhmm = (t) => String(t || '').slice(0, 5);
export const aMinutos = (t) => {
  const [h, m] = hhmm(t).split(':').map(Number);
  return h * 60 + m;
};
