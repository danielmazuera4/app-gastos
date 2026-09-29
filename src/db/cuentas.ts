import type { SQLiteDatabase } from 'expo-sqlite';

export type Cuenta = {
  id: number;
  nombre: string;
  color: string;
  saldo_inicial: number;
  /** Calculado: saldo_inicial + ingresos − gastos. */
  saldo: number;
};

const CONSULTA_CUENTAS = `
  SELECT c.id, c.nombre, c.color, c.saldo_inicial,
         c.saldo_inicial + COALESCE(SUM(CASE WHEN m.tipo = 'ingreso' THEN m.monto ELSE -m.monto END), 0) AS saldo
  FROM cuentas c
  LEFT JOIN movimientos m ON m.cuenta_id = c.id
`;

export async function listarCuentas(db: SQLiteDatabase): Promise<Cuenta[]> {
  return db.getAllAsync<Cuenta>(`${CONSULTA_CUENTAS} GROUP BY c.id ORDER BY c.id`);
}

export async function obtenerCuenta(db: SQLiteDatabase, id: number): Promise<Cuenta | null> {
  return db.getFirstAsync<Cuenta>(`${CONSULTA_CUENTAS} WHERE c.id = ? GROUP BY c.id`, id);
}

export async function crearCuenta(
  db: SQLiteDatabase,
  datos: { nombre: string; color: string; saldoInicial: number },
): Promise<number> {
  const r = await db.runAsync(
    'INSERT INTO cuentas (nombre, color, saldo_inicial) VALUES (?, ?, ?)',
    datos.nombre.trim(),
    datos.color,
    datos.saldoInicial,
  );
  return r.lastInsertRowId;
}

/** Borra la cuenta y todos sus movimientos. */
export async function eliminarCuenta(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM cuentas WHERE id = ?', id);
}

export function totalDisponible(cuentas: Cuenta[]): number {
  return cuentas.reduce((suma, c) => suma + c.saldo, 0);
}
