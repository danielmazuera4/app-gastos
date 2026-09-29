import type { SQLiteDatabase } from 'expo-sqlite';

import { fechasDePago, hoyISO, type Frecuencia } from '../utils/formato';
import { agregarMovimiento } from './movimientos';
import { CATEGORIA_PAGO_DEUDA } from './schema';

type FilaDeuda = {
  id: number;
  nombre: string;
  monto_total: number;
  cuota: number | null;
  dia_pago: number | null;
  fecha_fin: string | null;
  frecuencia: Frecuencia;
  tarjeta_id: number | null;
  creada: string | null;
  pagado: number;
};

export type Deuda = FilaDeuda & {
  pendiente: number;
  /** 0 a 1 */
  progreso: number;
  /** Próxima fecha de pago (si tiene día de pago y aún se debe). */
  proximoPago: string | null;
  /** Fecha en que se termina de pagar: la que puso el usuario o una estimada por cuotas. */
  fechaFin: string | null;
  cuotasRestantes: number | null;
  cuotasTotales: number | null;
  cuotasPagadas: number | null;
};

type FilaTarjeta = { id: number; nombre: string; dia_pago: number; creada: string | null };

export type Tarjeta = {
  id: number;
  nombre: string;
  dia_pago: number;
  creada: string | null;
  compras: Deuda[];
  pendiente: number;
  /** Suma de las cuotas del mes de las compras que aún se deben. */
  pagoMes: number;
  proximoPago: string | null;
  fechaFin: string | null;
};

export type ProximoPago = {
  /** "d-3" para una deuda, "t-1" para una tarjeta. */
  clave: string;
  nombre: string;
  fecha: string;
  monto: number;
};

export type ResumenDeudas = {
  totalPendiente: number;
  proximo: ProximoPago | null;
  /** La última fecha en la que se termina de pagar todo. null si falta información. */
  libreEn: string | null;
};

const CONSULTA_DEUDAS = `
  SELECT d.*, COALESCE(SUM(p.monto), 0) AS pagado
  FROM deudas d
  LEFT JOIN pagos_deuda p ON p.deuda_id = d.id
`;

function completarDeuda(f: FilaDeuda): Deuda {
  const pendiente = Math.max(f.monto_total - f.pagado, 0);
  const proximoPago = pendiente > 0 && f.dia_pago ? fechasDePago(f.dia_pago, f.frecuencia, 1)[0] : null;

  let cuotasRestantes: number | null = null;
  let cuotasTotales: number | null = null;
  let cuotasPagadas: number | null = null;
  let fechaFin = f.fecha_fin;
  if (f.cuota && f.cuota > 0) {
    cuotasRestantes = Math.ceil(pendiente / f.cuota);
    cuotasTotales = Math.ceil(f.monto_total / f.cuota);
    cuotasPagadas = Math.max(cuotasTotales - cuotasRestantes, 0);
    if (!fechaFin && pendiente > 0 && f.dia_pago) {
      const fechas = fechasDePago(f.dia_pago, f.frecuencia, cuotasRestantes);
      fechaFin = fechas[fechas.length - 1] ?? null;
    }
  }

  return {
    ...f,
    pendiente,
    progreso: f.monto_total > 0 ? Math.min(f.pagado / f.monto_total, 1) : 0,
    proximoPago,
    fechaFin,
    cuotasRestantes,
    cuotasTotales,
    cuotasPagadas,
  };
}

function ordenarPorProximoPago<T extends { pendiente: number; proximoPago: string | null }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    if ((a.pendiente > 0) !== (b.pendiente > 0)) return a.pendiente > 0 ? -1 : 1;
    return (a.proximoPago ?? '9999').localeCompare(b.proximoPago ?? '9999');
  });
}

function fechaMaxima(fechas: (string | null)[]): string | null {
  if (fechas.length === 0 || fechas.some((f) => !f)) return null;
  return (fechas as string[]).reduce((max, f) => (f > max ? f : max));
}

function armarTarjeta(t: FilaTarjeta, compras: Deuda[]): Tarjeta {
  const activas = compras.filter((c) => c.pendiente > 0);
  const pendiente = activas.reduce((s, c) => s + c.pendiente, 0);
  const pagoMes = activas.reduce((s, c) => s + Math.min(c.cuota ?? c.pendiente, c.pendiente), 0);
  return {
    ...t,
    compras: ordenarPorProximoPago(compras),
    pendiente,
    pagoMes,
    proximoPago: pendiente > 0 ? fechasDePago(t.dia_pago, 'mensual', 1)[0] : null,
    fechaFin: activas.length > 0 ? fechaMaxima(activas.map((c) => c.fechaFin)) : null,
  };
}

/** Deudas sueltas (moto, celular…) y tarjetas de crédito con sus compras a cuotas. */
export async function listarDeudasYTarjetas(db: SQLiteDatabase): Promise<{ deudas: Deuda[]; tarjetas: Tarjeta[] }> {
  const [filas, tarjetas] = await Promise.all([
    db.getAllAsync<FilaDeuda>(`${CONSULTA_DEUDAS} GROUP BY d.id`),
    db.getAllAsync<FilaTarjeta>('SELECT * FROM tarjetas ORDER BY id'),
  ]);
  const todas = filas.map(completarDeuda);
  return {
    deudas: ordenarPorProximoPago(todas.filter((d) => d.tarjeta_id === null)),
    tarjetas: ordenarPorProximoPago(tarjetas.map((t) => armarTarjeta(t, todas.filter((d) => d.tarjeta_id === t.id)))),
  };
}

export async function obtenerDeuda(db: SQLiteDatabase, id: number): Promise<Deuda | null> {
  const fila = await db.getFirstAsync<FilaDeuda>(`${CONSULTA_DEUDAS} WHERE d.id = ? GROUP BY d.id`, id);
  return fila ? completarDeuda(fila) : null;
}

export async function obtenerTarjeta(db: SQLiteDatabase, id: number): Promise<Tarjeta | null> {
  const t = await db.getFirstAsync<FilaTarjeta>('SELECT * FROM tarjetas WHERE id = ?', id);
  if (!t) return null;
  const filas = await db.getAllAsync<FilaDeuda>(`${CONSULTA_DEUDAS} WHERE d.tarjeta_id = ? GROUP BY d.id`, id);
  return armarTarjeta(t, filas.map(completarDeuda));
}

export function resumirDeudas(deudas: Deuda[], tarjetas: Tarjeta[]): ResumenDeudas {
  const items = [
    ...deudas.map((d) => ({
      clave: `d-${d.id}`,
      nombre: d.nombre,
      pendiente: d.pendiente,
      proximoPago: d.proximoPago,
      monto: Math.min(d.cuota ?? d.pendiente, d.pendiente),
      fechaFin: d.fechaFin,
    })),
    ...tarjetas.map((t) => ({
      clave: `t-${t.id}`,
      nombre: t.nombre,
      pendiente: t.pendiente,
      proximoPago: t.proximoPago,
      monto: t.pagoMes,
      fechaFin: t.fechaFin,
    })),
  ].filter((i) => i.pendiente > 0);

  let proximo: ProximoPago | null = null;
  for (const i of items) {
    if (i.proximoPago && (!proximo || i.proximoPago < proximo.fecha)) {
      proximo = { clave: i.clave, nombre: i.nombre, fecha: i.proximoPago, monto: i.monto };
    }
  }

  return {
    totalPendiente: items.reduce((s, i) => s + i.pendiente, 0),
    proximo,
    libreEn: fechaMaxima(items.map((i) => i.fechaFin)),
  };
}

export async function crearDeuda(
  db: SQLiteDatabase,
  datos: {
    nombre: string;
    montoTotal: number;
    cuota: number | null;
    diaPago: number | null;
    frecuencia: Frecuencia;
    fechaFin: string | null;
  },
): Promise<number> {
  const r = await db.runAsync(
    'INSERT INTO deudas (nombre, monto_total, cuota, dia_pago, frecuencia, fecha_fin, creada) VALUES (?, ?, ?, ?, ?, ?, ?)',
    datos.nombre.trim(),
    datos.montoTotal,
    datos.cuota,
    datos.diaPago,
    datos.frecuencia,
    datos.fechaFin,
    hoyISO(),
  );
  return r.lastInsertRowId;
}

export async function crearTarjeta(db: SQLiteDatabase, datos: { nombre: string; diaPago: number }): Promise<number> {
  const r = await db.runAsync(
    'INSERT INTO tarjetas (nombre, dia_pago, creada) VALUES (?, ?, ?)',
    datos.nombre.trim(),
    datos.diaPago,
    hoyISO(),
  );
  return r.lastInsertRowId;
}

/**
 * Agrega una compra a cuotas a la tarjeta.
 * Si ya se pagaron cuotas antes de empezar a usar la app, se registran como pagos
 * que NO descuentan de ninguna cuenta (no tienen movimiento).
 */
export async function agregarCompra(
  db: SQLiteDatabase,
  datos: { tarjetaId: number; nombre: string; valor: number; cuotas: number; cuotasPagadas: number },
): Promise<void> {
  await db.withTransactionAsync(async () => {
    const tarjeta = await db.getFirstAsync<{ dia_pago: number }>('SELECT dia_pago FROM tarjetas WHERE id = ?', datos.tarjetaId);
    if (!tarjeta) throw new Error('La tarjeta no existe');

    const cuota = Math.ceil(datos.valor / datos.cuotas);
    const r = await db.runAsync(
      `INSERT INTO deudas (nombre, monto_total, cuota, dia_pago, frecuencia, tarjeta_id, creada)
       VALUES (?, ?, ?, ?, 'mensual', ?, ?)`,
      datos.nombre.trim(),
      datos.valor,
      cuota,
      tarjeta.dia_pago,
      datos.tarjetaId,
      hoyISO(),
    );

    const yaPagado = Math.min(cuota * datos.cuotasPagadas, datos.valor);
    if (yaPagado > 0) {
      await db.runAsync(
        'INSERT INTO pagos_deuda (deuda_id, movimiento_id, monto, fecha) VALUES (?, NULL, ?, ?)',
        r.lastInsertRowId,
        yaPagado,
        hoyISO(),
      );
    }
  });
}

async function idCategoriaPagoDeuda(db: SQLiteDatabase): Promise<number | null> {
  const categoria = await db.getFirstAsync<{ id: number }>(
    "SELECT id FROM categorias WHERE nombre = ? AND tipo = 'gasto'",
    CATEGORIA_PAGO_DEUDA,
  );
  return categoria?.id ?? null;
}

/**
 * Registra un pago: crea un gasto en la cuenta elegida (así baja el saldo)
 * y un registro en pagos_deuda (así baja lo que se debe). Todo en una transacción.
 */
export async function pagarDeuda(
  db: SQLiteDatabase,
  datos: { deudaId: number; cuentaId: number; monto: number; fecha?: string },
): Promise<void> {
  const fecha = datos.fecha ?? hoyISO();
  await db.withTransactionAsync(async () => {
    const deuda = await db.getFirstAsync<{ nombre: string }>('SELECT nombre FROM deudas WHERE id = ?', datos.deudaId);
    if (!deuda) throw new Error('La deuda no existe');

    const movimientoId = await agregarMovimiento(db, {
      cuentaId: datos.cuentaId,
      categoriaId: await idCategoriaPagoDeuda(db),
      tipo: 'gasto',
      monto: datos.monto,
      descripcion: `Pago: ${deuda.nombre}`,
      fecha,
    });

    await db.runAsync(
      'INSERT INTO pagos_deuda (deuda_id, movimiento_id, monto, fecha) VALUES (?, ?, ?, ?)',
      datos.deudaId,
      movimientoId,
      datos.monto,
      fecha,
    );
  });
}

/**
 * Reparte un pago de la tarjeta entre sus compras.
 * Primero cubre la cuota de cada compra; si sobra, abona a las compras en orden
 * (la que termina primero, primero). Se crea un solo gasto en la cuenta.
 */
export function repartirPagoTarjeta(compras: Deuda[], monto: number): { deudaId: number; monto: number }[] {
  const activas = ordenarPorFin(compras.filter((c) => c.pendiente > 0));
  const asignado = new Map<number, number>();
  let restante = monto;

  for (const c of activas) {
    const parte = Math.min(c.cuota ?? c.pendiente, c.pendiente, restante);
    if (parte > 0) asignado.set(c.id, parte);
    restante -= parte;
  }
  for (const c of activas) {
    if (restante <= 0) break;
    const ya = asignado.get(c.id) ?? 0;
    const parte = Math.min(c.pendiente - ya, restante);
    if (parte > 0) asignado.set(c.id, ya + parte);
    restante -= parte;
  }

  return [...asignado.entries()].map(([deudaId, m]) => ({ deudaId, monto: m }));
}

function ordenarPorFin(compras: Deuda[]): Deuda[] {
  return [...compras].sort((a, b) => (a.fechaFin ?? '9999').localeCompare(b.fechaFin ?? '9999') || a.id - b.id);
}

export async function pagarTarjeta(
  db: SQLiteDatabase,
  datos: { tarjetaId: number; cuentaId: number; monto: number; fecha?: string },
): Promise<void> {
  const fecha = datos.fecha ?? hoyISO();
  const tarjeta = await obtenerTarjeta(db, datos.tarjetaId);
  if (!tarjeta) throw new Error('La tarjeta no existe');
  if (datos.monto > tarjeta.pendiente) throw new Error('El pago es mayor a lo que se debe en la tarjeta');

  const reparto = repartirPagoTarjeta(tarjeta.compras, datos.monto);

  await db.withTransactionAsync(async () => {
    const movimientoId = await agregarMovimiento(db, {
      cuentaId: datos.cuentaId,
      categoriaId: await idCategoriaPagoDeuda(db),
      tipo: 'gasto',
      monto: datos.monto,
      descripcion: `Pago: ${tarjeta.nombre}`,
      fecha,
    });
    for (const r of reparto) {
      await db.runAsync(
        'INSERT INTO pagos_deuda (deuda_id, movimiento_id, monto, fecha) VALUES (?, ?, ?, ?)',
        r.deudaId,
        movimientoId,
        r.monto,
        fecha,
      );
    }
  });
}

/** Borra la deuda (o compra) y su historial de pagos. Los gastos ya descontados de las cuentas se conservan. */
export async function eliminarDeuda(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM deudas WHERE id = ?', id);
}

/** Borra la tarjeta y todas sus compras. Los pagos ya descontados de las cuentas se conservan. */
export async function eliminarTarjeta(db: SQLiteDatabase, id: number): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM deudas WHERE tarjeta_id = ?', id);
    await db.runAsync('DELETE FROM tarjetas WHERE id = ?', id);
  });
}
