import type { SQLiteDatabase } from 'expo-sqlite';

import { GRUPO_POR_DEFECTO } from './schema';

export type Cuenta = {
  id: number;
  nombre: string;
  color: string;
  grupo: string;
  saldo_inicial: number;
  /** Calculado: saldo_inicial + ingresos − gastos. */
  saldo: number;
};

export type GrupoCuentas = {
  nombre: string;
  total: number;
  cuentas: Cuenta[];
};

const CONSULTA_CUENTAS = `
  SELECT c.id, c.nombre, c.color, c.grupo, c.saldo_inicial,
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

/** Nombres de los grupos que ya existen, con "Personal" siempre primero. */
export async function listarGrupos(db: SQLiteDatabase): Promise<string[]> {
  const filas = await db.getAllAsync<{ grupo: string }>('SELECT grupo FROM cuentas GROUP BY grupo ORDER BY MIN(id)');
  const grupos = filas.map((f) => f.grupo).filter((g) => g !== GRUPO_POR_DEFECTO);
  return [GRUPO_POR_DEFECTO, ...grupos];
}

export async function crearCuenta(
  db: SQLiteDatabase,
  datos: { nombre: string; color: string; grupo: string; saldoInicial: number },
): Promise<number> {
  const r = await db.runAsync(
    'INSERT INTO cuentas (nombre, color, grupo, saldo_inicial) VALUES (?, ?, ?, ?)',
    datos.nombre.trim(),
    datos.color,
    datos.grupo.trim() || GRUPO_POR_DEFECTO,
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

/** Agrupa las cuentas (Personal primero, luego los demás grupos en el orden en que se crearon). */
export function agruparCuentas(cuentas: Cuenta[]): GrupoCuentas[] {
  const grupos = new Map<string, Cuenta[]>();
  grupos.set(GRUPO_POR_DEFECTO, []);
  for (const c of cuentas) {
    const lista = grupos.get(c.grupo) ?? [];
    lista.push(c);
    grupos.set(c.grupo, lista);
  }
  return [...grupos.entries()]
    .filter(([, lista]) => lista.length > 0)
    .map(([nombre, lista]) => ({ nombre, cuentas: lista, total: totalDisponible(lista) }));
}
