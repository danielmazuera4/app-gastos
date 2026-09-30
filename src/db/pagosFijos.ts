import type { SQLiteDatabase } from 'expo-sqlite';

import { aISO, desdeISO, fechasDePago, hoyISO, ultimoDiaDelMes } from '../utils/formato';
import { agregarMovimiento } from './movimientos';

export type FrecuenciaFija = 'mensual' | 'quincenal' | 'anual';

type FilaPagoFijo = {
  id: number;
  nombre: string;
  monto: number;
  frecuencia: FrecuenciaFija;
  dia_pago: number;
  mes_pago: number | null;
  categoria_id: number | null;
  cuenta_id: number | null;
  creada: string;
  categoria: string | null;
  cuenta: string | null;
};

export type RegistroPago = { periodo: string; fecha: string; monto: number };

export type PagoFijo = FilaPagoFijo & {
  registros: RegistroPago[];
  /** El vencimiento que falta pagar (el más viejo sin pagar). */
  pendiente: string | null;
  /** El vencimiento pendiente ya pasó. */
  atrasado: boolean;
  /** Vencimientos que caen en el mes actual. */
  vencimientosMes: string[];
  /** Pagos hechos dentro del mes actual. */
  pagadosMes: RegistroPago[];
};

export type ResumenPagosFijos = {
  /** Lo que cuestan al mes los pagos mensuales y quincenales (los anuales van aparte). */
  alMes: number;
  /** Lo que ya se pagó este mes. */
  pagado: number;
  /** Lo que falta de los que están pendientes. */
  falta: number;
};

function sumarDias(iso: string, dias: number): string {
  const d = desdeISO(iso);
  d.setDate(d.getDate() + dias);
  return aISO(d);
}

/** Calcula el estado de un pago fijo a partir de sus pagos. Función pura para poder probarla. */
export function calcularEstado(f: FilaPagoFijo, registros: RegistroPago[], hoy: string = hoyISO()): PagoFijo {
  const pagados = new Set(registros.map((r) => r.periodo));
  // Se revisan vencimientos desde que se creó (máximo ~2 meses atrás) para detectar atrasados.
  const hace60 = sumarDias(hoy, -62);
  const desde = f.creada > hace60 ? f.creada : hace60;
  const fechas = fechasDePago(f.dia_pago, f.frecuencia, 40, desdeISO(desde), f.mes_pago);
  const pendiente = fechas.find((x) => !pagados.has(x)) ?? null;

  const mes = hoy.slice(0, 7);
  const [anio, m] = mes.split('-').map(Number);
  const inicioMes = `${mes}-01`;
  const finMes = `${mes}-${String(ultimoDiaDelMes(anio, m - 1)).padStart(2, '0')}`;
  const vencimientosMes = fechasDePago(f.dia_pago, f.frecuencia, 3, desdeISO(inicioMes), f.mes_pago).filter(
    (x) => x <= finMes && x >= f.creada,
  );

  return {
    ...f,
    registros: [...registros].sort((a, b) => b.fecha.localeCompare(a.fecha)),
    pendiente,
    atrasado: pendiente !== null && pendiente < hoy,
    vencimientosMes,
    pagadosMes: registros.filter((r) => r.fecha.slice(0, 7) === mes),
  };
}

/**
 * Los que hay que pagar ya: los mensuales/quincenales con un vencimiento sin pagar hasta fin de mes
 * (o que no se han pagado este mes), y los anuales si vencen en los próximos 30 días o están atrasados.
 */
export function pendientesPorPagar(pagos: PagoFijo[], hoy: string = hoyISO()): PagoFijo[] {
  const [anio, m] = hoy.split('-').map(Number);
  const finMes = `${hoy.slice(0, 7)}-${String(ultimoDiaDelMes(anio, m - 1)).padStart(2, '0')}`;
  const en30 = sumarDias(hoy, 30);
  return pagos.filter((p) => {
    if (!p.pendiente) return false;
    if (p.frecuencia === 'anual') return p.atrasado || p.pendiente <= en30;
    return p.pendiente <= finMes || p.pagadosMes.length === 0;
  });
}

export function resumirPagosFijos(pagos: PagoFijo[], hoy: string = hoyISO()): ResumenPagosFijos {
  const alMes = pagos.reduce(
    (s, p) => s + (p.frecuencia === 'mensual' ? p.monto : p.frecuencia === 'quincenal' ? p.monto * 2 : 0),
    0,
  );
  const pagado = pagos.reduce((s, p) => s + p.pagadosMes.reduce((t, r) => t + r.monto, 0), 0);
  const falta = pendientesPorPagar(pagos, hoy).reduce((s, p) => s + p.monto, 0);
  return { alMes, pagado, falta };
}

const CONSULTA = `
  SELECT pf.*, cat.nombre AS categoria, c.nombre AS cuenta
  FROM pagos_fijos pf
  LEFT JOIN categorias cat ON cat.id = pf.categoria_id
  LEFT JOIN cuentas c ON c.id = pf.cuenta_id
`;

async function leerRegistros(db: SQLiteDatabase, id?: number): Promise<Map<number, RegistroPago[]>> {
  const filas = await db.getAllAsync<RegistroPago & { pago_fijo_id: number }>(
    `SELECT r.pago_fijo_id, r.periodo, r.fecha, m.monto
     FROM pagos_fijos_registro r
     JOIN movimientos m ON m.id = r.movimiento_id
     ${id ? 'WHERE r.pago_fijo_id = ?' : ''}`,
    ...(id ? [id] : []),
  );
  const mapa = new Map<number, RegistroPago[]>();
  for (const { pago_fijo_id, ...r } of filas) {
    const lista = mapa.get(pago_fijo_id) ?? [];
    lista.push(r);
    mapa.set(pago_fijo_id, lista);
  }
  return mapa;
}

/** Todos los pagos fijos, el que vence primero arriba. */
export async function listarPagosFijos(db: SQLiteDatabase): Promise<PagoFijo[]> {
  const [filas, registros] = await Promise.all([db.getAllAsync<FilaPagoFijo>(`${CONSULTA} ORDER BY pf.id`), leerRegistros(db)]);
  return filas
    .map((f) => calcularEstado(f, registros.get(f.id) ?? []))
    .sort((a, b) => (a.pendiente ?? '9999').localeCompare(b.pendiente ?? '9999'));
}

export async function obtenerPagoFijo(db: SQLiteDatabase, id: number): Promise<PagoFijo | null> {
  const fila = await db.getFirstAsync<FilaPagoFijo>(`${CONSULTA} WHERE pf.id = ?`, id);
  if (!fila) return null;
  const registros = await leerRegistros(db, id);
  return calcularEstado(fila, registros.get(id) ?? []);
}

export async function crearPagoFijo(
  db: SQLiteDatabase,
  datos: {
    nombre: string;
    monto: number;
    frecuencia: FrecuenciaFija;
    diaPago: number;
    mesPago: number | null;
    categoriaId: number | null;
    cuentaId: number | null;
  },
): Promise<number> {
  const r = await db.runAsync(
    `INSERT INTO pagos_fijos (nombre, monto, frecuencia, dia_pago, mes_pago, categoria_id, cuenta_id, creada)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    datos.nombre.trim(),
    datos.monto,
    datos.frecuencia,
    datos.diaPago,
    datos.frecuencia === 'anual' ? datos.mesPago : null,
    datos.categoriaId,
    datos.cuentaId,
    hoyISO(),
  );
  return r.lastInsertRowId;
}

/**
 * Registra el pago del vencimiento `periodo`: crea el gasto en la cuenta (con la categoría
 * del pago fijo) y lo marca pagado. Si luego se borra ese gasto, vuelve a quedar pendiente.
 */
export async function registrarPagoFijo(
  db: SQLiteDatabase,
  datos: { pagoFijoId: number; cuentaId: number; monto: number; periodo: string; fecha?: string },
): Promise<void> {
  const fecha = datos.fecha ?? hoyISO();
  await db.withTransactionAsync(async () => {
    const pf = await db.getFirstAsync<{ nombre: string; categoria_id: number | null }>(
      'SELECT nombre, categoria_id FROM pagos_fijos WHERE id = ?',
      datos.pagoFijoId,
    );
    if (!pf) throw new Error('El pago fijo no existe');
    const movimientoId = await agregarMovimiento(db, {
      cuentaId: datos.cuentaId,
      categoriaId: pf.categoria_id,
      tipo: 'gasto',
      monto: datos.monto,
      descripcion: pf.nombre,
      fecha,
    });
    await db.runAsync(
      'INSERT INTO pagos_fijos_registro (pago_fijo_id, movimiento_id, periodo, fecha) VALUES (?, ?, ?, ?)',
      datos.pagoFijoId,
      movimientoId,
      datos.periodo,
      fecha,
    );
  });
}

/** Borra el pago fijo. Los gastos que ya registraste se quedan en tus cuentas. */
export async function eliminarPagoFijo(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM pagos_fijos WHERE id = ?', id);
}
