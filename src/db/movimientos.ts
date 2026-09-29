import type { SQLiteDatabase } from 'expo-sqlite';

export type TipoMovimiento = 'gasto' | 'ingreso';

export type Movimiento = {
  id: number;
  cuenta_id: number;
  categoria_id: number | null;
  tipo: TipoMovimiento;
  monto: number;
  descripcion: string;
  fecha: string;
  categoria: string | null;
};

export type Categoria = {
  id: number;
  nombre: string;
  tipo: TipoMovimiento;
};

export type NuevoMovimiento = {
  cuentaId: number;
  categoriaId: number | null;
  tipo: TipoMovimiento;
  monto: number;
  descripcion: string;
  fecha: string;
};

export async function listarMovimientosDeCuenta(db: SQLiteDatabase, cuentaId: number): Promise<Movimiento[]> {
  return db.getAllAsync<Movimiento>(
    `SELECT m.*, cat.nombre AS categoria
     FROM movimientos m
     LEFT JOIN categorias cat ON cat.id = m.categoria_id
     WHERE m.cuenta_id = ?
     ORDER BY m.fecha DESC, m.id DESC`,
    cuentaId,
  );
}

export async function agregarMovimiento(db: SQLiteDatabase, m: NuevoMovimiento): Promise<number> {
  const r = await db.runAsync(
    `INSERT INTO movimientos (cuenta_id, categoria_id, tipo, monto, descripcion, fecha)
     VALUES (?, ?, ?, ?, ?, ?)`,
    m.cuentaId,
    m.categoriaId,
    m.tipo,
    m.monto,
    m.descripcion.trim(),
    m.fecha,
  );
  return r.lastInsertRowId;
}

/** Si el movimiento era un pago de deuda, el pago también se borra (ON DELETE CASCADE). */
export async function eliminarMovimiento(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM movimientos WHERE id = ?', id);
}

/** Ingresos y gastos de un mes ("2026-09"). */
export async function resumenDelMes(db: SQLiteDatabase, mes: string): Promise<{ ingresos: number; gastos: number }> {
  const fila = await db.getFirstAsync<{ ingresos: number | null; gastos: number | null }>(
    `SELECT SUM(CASE WHEN tipo = 'ingreso' THEN monto END) AS ingresos,
            SUM(CASE WHEN tipo = 'gasto' THEN monto END) AS gastos
     FROM movimientos
     WHERE substr(fecha, 1, 7) = ?`,
    mes,
  );
  return { ingresos: fila?.ingresos ?? 0, gastos: fila?.gastos ?? 0 };
}

/** Gastos de un mes agrupados por categoría, de mayor a menor. */
export async function gastosPorCategoria(db: SQLiteDatabase, mes: string): Promise<{ nombre: string; total: number }[]> {
  return db.getAllAsync<{ nombre: string; total: number }>(
    `SELECT COALESCE(cat.nombre, 'Sin categoría') AS nombre, SUM(m.monto) AS total
     FROM movimientos m
     LEFT JOIN categorias cat ON cat.id = m.categoria_id
     WHERE m.tipo = 'gasto' AND substr(m.fecha, 1, 7) = ?
     GROUP BY nombre
     ORDER BY total DESC`,
    mes,
  );
}

export type MovimientoConCuenta = Movimiento & { cuenta: string };

/** Movimientos entre dos fechas (incluidas), del más reciente al más viejo, con el nombre de la cuenta. */
export async function listarMovimientosEnRango(
  db: SQLiteDatabase,
  desde: string,
  hasta: string,
): Promise<MovimientoConCuenta[]> {
  return db.getAllAsync<MovimientoConCuenta>(
    `SELECT m.*, cat.nombre AS categoria, c.nombre AS cuenta
     FROM movimientos m
     JOIN cuentas c ON c.id = m.cuenta_id
     LEFT JOIN categorias cat ON cat.id = m.categoria_id
     WHERE m.fecha BETWEEN ? AND ?
     ORDER BY m.fecha DESC, m.id DESC`,
    desde,
    hasta,
  );
}

export async function listarCategorias(db: SQLiteDatabase, tipo: TipoMovimiento): Promise<Categoria[]> {
  return db.getAllAsync<Categoria>('SELECT * FROM categorias WHERE tipo = ? ORDER BY id', tipo);
}

export async function crearCategoria(db: SQLiteDatabase, nombre: string, tipo: TipoMovimiento): Promise<number> {
  const r = await db.runAsync('INSERT INTO categorias (nombre, tipo) VALUES (?, ?)', nombre.trim(), tipo);
  return r.lastInsertRowId;
}
