import type { SQLiteDatabase } from 'expo-sqlite';

import { hoyISO, proximaFechaPago, sumarMeses } from '../utils/formato';
import { agregarMovimiento } from './movimientos';
import { CATEGORIA_PAGO_DEUDA } from './schema';

type FilaDeuda = {
  id: number;
  nombre: string;
  monto_total: number;
  cuota: number | null;
  dia_pago: number | null;
  fecha_fin: string | null;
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
};

export type ResumenDeudas = {
  totalPendiente: number;
  proximo: { deuda: Deuda; fecha: string; monto: number } | null;
  /** La última fecha en la que se termina de pagar todo. null si falta información. */
  libreEn: string | null;
};

function completarDeuda(f: FilaDeuda): Deuda {
  const pendiente = Math.max(f.monto_total - f.pagado, 0);
  const proximoPago = pendiente > 0 && f.dia_pago ? proximaFechaPago(f.dia_pago) : null;

  let cuotasRestantes: number | null = null;
  let fechaFin = f.fecha_fin;
  if (pendiente > 0 && f.cuota && f.cuota > 0) {
    cuotasRestantes = Math.ceil(pendiente / f.cuota);
    if (!fechaFin && proximoPago) {
      fechaFin = sumarMeses(proximoPago, cuotasRestantes - 1, f.dia_pago ?? undefined);
    }
  }

  return {
    ...f,
    pendiente,
    progreso: f.monto_total > 0 ? Math.min(f.pagado / f.monto_total, 1) : 0,
    proximoPago,
    fechaFin,
    cuotasRestantes,
  };
}

/** Deudas pendientes primero (la más próxima a pagar arriba), las pagadas al final. */
export async function listarDeudas(db: SQLiteDatabase): Promise<Deuda[]> {
  const filas = await db.getAllAsync<FilaDeuda>(
    `SELECT d.*, COALESCE(SUM(p.monto), 0) AS pagado
     FROM deudas d
     LEFT JOIN pagos_deuda p ON p.deuda_id = d.id
     GROUP BY d.id`,
  );
  return filas.map(completarDeuda).sort((a, b) => {
    if ((a.pendiente > 0) !== (b.pendiente > 0)) return a.pendiente > 0 ? -1 : 1;
    return (a.proximoPago ?? '9999').localeCompare(b.proximoPago ?? '9999');
  });
}

export async function obtenerDeuda(db: SQLiteDatabase, id: number): Promise<Deuda | null> {
  const fila = await db.getFirstAsync<FilaDeuda>(
    `SELECT d.*, COALESCE(SUM(p.monto), 0) AS pagado
     FROM deudas d
     LEFT JOIN pagos_deuda p ON p.deuda_id = d.id
     WHERE d.id = ?
     GROUP BY d.id`,
    id,
  );
  return fila ? completarDeuda(fila) : null;
}

export function resumirDeudas(deudas: Deuda[]): ResumenDeudas {
  const pendientes = deudas.filter((d) => d.pendiente > 0);
  const totalPendiente = pendientes.reduce((s, d) => s + d.pendiente, 0);

  let proximo: ResumenDeudas['proximo'] = null;
  for (const d of pendientes) {
    if (d.proximoPago && (!proximo || d.proximoPago < proximo.fecha)) {
      proximo = { deuda: d, fecha: d.proximoPago, monto: Math.min(d.cuota ?? d.pendiente, d.pendiente) };
    }
  }

  let libreEn: string | null = null;
  if (pendientes.length > 0 && pendientes.every((d) => d.fechaFin)) {
    libreEn = pendientes.reduce((max, d) => (d.fechaFin! > max ? d.fechaFin! : max), pendientes[0].fechaFin!);
  }

  return { totalPendiente, proximo, libreEn };
}

export async function crearDeuda(
  db: SQLiteDatabase,
  datos: { nombre: string; montoTotal: number; cuota: number | null; diaPago: number | null; fechaFin: string | null },
): Promise<number> {
  const r = await db.runAsync(
    'INSERT INTO deudas (nombre, monto_total, cuota, dia_pago, fecha_fin) VALUES (?, ?, ?, ?, ?)',
    datos.nombre.trim(),
    datos.montoTotal,
    datos.cuota,
    datos.diaPago,
    datos.fechaFin,
  );
  return r.lastInsertRowId;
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

    const categoria = await db.getFirstAsync<{ id: number }>(
      "SELECT id FROM categorias WHERE nombre = ? AND tipo = 'gasto'",
      CATEGORIA_PAGO_DEUDA,
    );

    const movimientoId = await agregarMovimiento(db, {
      cuentaId: datos.cuentaId,
      categoriaId: categoria?.id ?? null,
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

/** Borra la deuda y su historial de pagos. Los gastos ya descontados de las cuentas se conservan. */
export async function eliminarDeuda(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM deudas WHERE id = ?', id);
}
