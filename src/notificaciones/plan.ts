/**
 * Lógica pura de los avisos de pago: a partir de las deudas y tarjetas calcula
 * qué pagos vienen y qué notificaciones programar. No toca nada nativo, así se puede probar.
 */
import { aISO, desdeISO, fechasDePago, formatoFecha, formatoPlata, type Frecuencia } from '../utils/formato';

export const HORA_AVISO = 8;
/** Hasta cuántos días hacia adelante se programan avisos. */
export const DIAS_HORIZONTE = 95;

export type Obligacion = {
  nombre: string;
  diaPago: number;
  frecuencia: Frecuencia;
  /** Lo que se paga cada vez (cuota o pago del mes de la tarjeta). null = sin cuota fija. */
  cuota: number | null;
  pendiente: number;
  /** Pagos reales (que salieron de una cuenta), para saber si la cuota del periodo ya se pagó. */
  pagos: { fecha: string; monto: number }[];
  /** Fecha en que se creó en la app; si es null no se revisan cuotas atrasadas de antes. */
  creada: string | null;
  /** Mes (1 a 12) de los pagos anuales. */
  mesPago?: number | null;
};

export type PagoProgramado = {
  nombre: string;
  fecha: string;
  monto: number;
  /** La fecha ya pasó y no se ha pagado. */
  atrasado: boolean;
};

export type Aviso = {
  fecha: Date;
  titulo: string;
  cuerpo: string;
};

function sumarDias(iso: string, dias: number): string {
  const d = desdeISO(iso);
  d.setDate(d.getDate() + dias);
  return aISO(d);
}

/**
 * Los próximos pagos de una deuda o tarjeta, teniendo en cuenta lo que ya se pagó en el periodo.
 * Si la cuota anterior no se pagó, aparece como atrasada.
 */
export function proximosPagos(o: Obligacion, hoy: string, dias = DIAS_HORIZONTE): PagoProgramado[] {
  if (o.pendiente <= 0) return [];
  const limite = sumarDias(hoy, dias);

  const desde = o.frecuencia === 'anual' ? sumarDias(hoy, -400) : sumarDias(hoy, -45);
  const fechas = fechasDePago(o.diaPago, o.frecuencia, 40, desdeISO(desde), o.mesPago);
  const idx = fechas.findIndex((f) => f >= hoy);
  if (idx < 0) return [];

  // Sin cuota fija: solo se avisa el próximo pago por lo que falta.
  if (!o.cuota || o.cuota <= 0) {
    return fechas[idx] <= limite ? [{ nombre: o.nombre, fecha: fechas[idx], monto: o.pendiente, atrasado: false }] : [];
  }

  const cuota = o.cuota;
  const anterior = idx > 0 ? fechas[idx - 1] : null;
  const antesDeAnterior = idx > 1 ? fechas[idx - 2] : '0000-00-00';
  // Lo pagado desde que empezó el periodo de la cuota anterior.
  let pagado = o.pagos.filter((p) => p.fecha > antesDeAnterior && p.fecha <= hoy).reduce((s, p) => s + p.monto, 0);

  const resultado: PagoProgramado[] = [];
  let restante = o.pendiente;

  if (anterior && o.creada && anterior >= o.creada) {
    if (pagado >= cuota) {
      pagado -= cuota;
    } else {
      const monto = Math.min(cuota - pagado, restante);
      resultado.push({ nombre: o.nombre, fecha: anterior, monto, atrasado: true });
      restante -= monto;
      pagado = 0;
    }
  }

  for (let i = idx; i < fechas.length && restante > 0 && fechas[i] <= limite; i++) {
    if (pagado >= cuota) {
      // Esta cuota ya se adelantó.
      pagado -= cuota;
      continue;
    }
    const monto = Math.min(cuota - pagado, restante);
    pagado = 0;
    resultado.push({ nombre: o.nombre, fecha: fechas[i], monto, atrasado: false });
    restante -= monto;
  }
  return resultado;
}

function aLaHora(iso: string): Date {
  const d = desdeISO(iso);
  d.setHours(HORA_AVISO, 0, 0, 0);
  return d;
}

/** Fechas de inicio de quincena (día 1 y 16) desde hoy hasta el horizonte. */
function iniciosDeQuincena(hoy: string, dias: number): { inicio: string; fin: string }[] {
  const res: { inicio: string; fin: string }[] = [];
  const base = desdeISO(hoy);
  for (let m = 0; m <= Math.ceil(dias / 30) + 1; m++) {
    const anio = base.getFullYear();
    const mes = base.getMonth() + m;
    const ultimo = new Date(anio, mes + 1, 0).getDate();
    res.push({ inicio: aISO(new Date(anio, mes, 1)), fin: aISO(new Date(anio, mes, 15)) });
    res.push({ inicio: aISO(new Date(anio, mes, 16)), fin: aISO(new Date(anio, mes, ultimo)) });
  }
  return res;
}

/** Todas las notificaciones a programar: resumen de quincena, 3 días antes, un día antes, el día y atrasado. */
export function planDeAvisos(obligaciones: Obligacion[], ahora: Date = new Date(), dias = DIAS_HORIZONTE): Aviso[] {
  const hoy = aISO(ahora);
  const limite = new Date(ahora.getTime() + dias * 86400000);
  const pagos = obligaciones.flatMap((o) => proximosPagos(o, hoy, dias));
  const avisos: Aviso[] = [];
  const agregar = (fecha: Date, titulo: string, cuerpo: string) => {
    if (fecha > ahora && fecha <= limite) avisos.push({ fecha, titulo, cuerpo });
  };

  for (const p of pagos) {
    const detalle = `${p.nombre}: ${formatoPlata(p.monto)}`;
    if (!p.atrasado) {
      agregar(aLaHora(sumarDias(p.fecha, -3)), 'Pago en 3 días', `En 3 días pagas ${detalle} (${formatoFecha(p.fecha)})`);
      agregar(aLaHora(sumarDias(p.fecha, -1)), 'Pago mañana', `Mañana pagas ${detalle}`);
      agregar(aLaHora(p.fecha), 'Pago hoy', `Hoy pagas ${detalle}`);
    }
    agregar(
      aLaHora(sumarDias(p.fecha, 1)),
      'Pago atrasado',
      `No has registrado el pago de ${detalle}. Venció el ${formatoFecha(p.fecha)}.`,
    );
  }

  for (const q of iniciosDeQuincena(hoy, dias)) {
    const enQuincena = pagos
      .filter((p) => !p.atrasado && p.fecha >= q.inicio && p.fecha <= q.fin)
      .sort((a, b) => a.fecha.localeCompare(b.fecha));
    if (enQuincena.length === 0) continue;
    const total = enQuincena.reduce((s, p) => s + p.monto, 0);
    const lista = enQuincena.map((p) => `${p.nombre} ${formatoPlata(p.monto)} (${formatoFecha(p.fecha)})`).join(', ');
    agregar(aLaHora(q.inicio), 'Pagos de esta quincena', `Esta quincena pagas: ${lista}. Total ${formatoPlata(total)}`);
  }

  return avisos.sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
}
