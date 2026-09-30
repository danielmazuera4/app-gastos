const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** 1520000 -> "$1.520.000" */
export function formatoPlata(valor: number): string {
  const entero = Math.round(Math.abs(valor));
  const conPuntos = String(entero).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${valor < 0 ? '−' : ''}$${conPuntos}`;
}

/** Igual que formatoPlata pero siempre con signo: "+$50.000" / "−$18.000" */
export function formatoPlataConSigno(valor: number, tipo: 'ingreso' | 'gasto'): string {
  return `${tipo === 'ingreso' ? '+' : '−'}${formatoPlata(Math.abs(valor))}`;
}

/** "$1.520.000" o "1520000" -> 1520000 */
export function parsearMonto(texto: string): number {
  const soloDigitos = texto.replace(/\D/g, '');
  return soloDigitos ? parseInt(soloDigitos, 10) : 0;
}

/** Fecha local en formato AAAA-MM-DD. */
export function aISO(fecha: Date): string {
  const a = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${a}-${m}-${d}`;
}

export function desdeISO(iso: string): Date {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d);
}

export function hoyISO(): string {
  return aISO(new Date());
}

export function ayerISO(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return aISO(d);
}

/** "2026-09" */
export function mesActual(): string {
  return hoyISO().slice(0, 7);
}

export function esFechaValida(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = desdeISO(iso);
  return aISO(d) === iso;
}

/** "2026-10-05" -> "5 oct" (agrega el año si no es el actual) */
export function formatoFecha(iso: string): string {
  const d = desdeISO(iso);
  const base = `${d.getDate()} ${MESES[d.getMonth()]}`;
  return d.getFullYear() === new Date().getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

/** "2027-03-05" -> "Mar 2027" */
export function formatoMesAnio(iso: string): string {
  const d = desdeISO(iso);
  const mes = MESES[d.getMonth()];
  return `${mes.charAt(0).toUpperCase()}${mes.slice(1)} ${d.getFullYear()}`;
}

/** "Hoy", "Ayer" o "5 oct" */
export function fechaRelativa(iso: string): string {
  if (iso === hoyISO()) return 'Hoy';
  if (iso === ayerISO()) return 'Ayer';
  return formatoFecha(iso);
}

/** Días que faltan desde hoy hasta la fecha (0 = hoy). */
export function diasHasta(iso: string): number {
  const hoy = desdeISO(hoyISO());
  const objetivo = desdeISO(iso);
  return Math.round((objetivo.getTime() - hoy.getTime()) / 86400000);
}

function diasDelMes(anio: number, mes: number): number {
  return new Date(anio, mes + 1, 0).getDate();
}

/** Fecha con ese día del mes, ajustado si el mes es más corto (ej. 31 en febrero). */
function fechaConDia(anio: number, mes: number, dia: number): Date {
  return new Date(anio, mes, Math.min(dia, diasDelMes(anio, mes)));
}

/** Próxima fecha (hoy o después) en la que cae el día de pago. */
export function proximaFechaPago(diaPago: number, desde: Date = new Date()): string {
  const base = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate());
  let candidata = fechaConDia(base.getFullYear(), base.getMonth(), diaPago);
  if (candidata < base) {
    candidata = fechaConDia(base.getFullYear(), base.getMonth() + 1, diaPago);
  }
  return aISO(candidata);
}

export type Frecuencia = 'mensual' | 'quincenal' | 'anual';

/** Días del mes en que se paga: mensual → [5]; quincenal → [5, 20]. */
export function diasDePago(diaPago: number, frecuencia: Frecuencia): number[] {
  if (frecuencia !== 'quincenal') return [diaPago];
  const primero = diaPago > 15 ? diaPago - 15 : diaPago;
  return [primero, primero + 15];
}

/**
 * Las próximas `cantidad` fechas de pago desde `desde` (incluida).
 * Si el mes es más corto (ej. 30 en febrero) se paga el último día.
 * Para frecuencia anual, `mesPago` es el mes (1 a 12).
 */
export function fechasDePago(
  diaPago: number,
  frecuencia: Frecuencia,
  cantidad: number,
  desde: Date = new Date(),
  mesPago?: number | null,
): string[] {
  const base = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate());
  const fechas: string[] = [];
  if (frecuencia === 'anual') {
    const mes = (mesPago ?? 1) - 1;
    for (let anio = base.getFullYear(); fechas.length < cantidad && anio < base.getFullYear() + 100; anio++) {
      const f = fechaConDia(anio, mes, diaPago);
      if (f >= base) fechas.push(aISO(f));
    }
    return fechas;
  }
  const dias = diasDePago(diaPago, frecuencia);
  for (let mes = 0; fechas.length < cantidad && mes < 600; mes++) {
    for (const dia of dias) {
      const f = fechaConDia(base.getFullYear(), base.getMonth() + mes, dia);
      if (f >= base && fechas.length < cantidad) fechas.push(aISO(f));
    }
  }
  return fechas;
}

/** "Cada mes, día 5" / "Cada quincena, días 5 y 20" / "Cada año, 12 mar" */
export function textoFrecuencia(diaPago: number, frecuencia: Frecuencia, mesPago?: number | null): string {
  if (frecuencia === 'mensual') return `Cada mes, día ${diaPago}`;
  if (frecuencia === 'anual') return `Cada año, ${diaPago} ${MESES[(mesPago ?? 1) - 1]}`;
  const [a, b] = diasDePago(diaPago, frecuencia);
  return `Cada quincena, días ${a} y ${b}`;
}

const MESES_LARGOS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];
const DIAS_SEMANA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/** (2026, 8) -> "Septiembre 2026" (mes base 0) */
export function nombreMes(anio: number, mes: number): string {
  return `${MESES_LARGOS[mes]} ${anio}`;
}

/** "2026-09-29" -> "Martes 29" */
export function diaDeLaSemana(iso: string): string {
  const d = desdeISO(iso);
  return `${DIAS_SEMANA[d.getDay()]} ${d.getDate()}`;
}

export function ultimoDiaDelMes(anio: number, mes: number): number {
  return diasDelMes(anio, mes);
}

/** Suma meses a una fecha conservando el día de pago. */
export function sumarMeses(iso: string, meses: number, diaPago?: number): string {
  const d = desdeISO(iso);
  const dia = diaPago ?? d.getDate();
  const destino = new Date(d.getFullYear(), d.getMonth() + meses, 1);
  return aISO(fechaConDia(destino.getFullYear(), destino.getMonth(), dia));
}
