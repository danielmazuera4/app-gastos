import type { SQLiteDatabase } from 'expo-sqlite';

const VERSION_ACTUAL = 1;

/** Categoría que se usa automáticamente al pagar una deuda. */
export const CATEGORIA_PAGO_DEUDA = 'Pago de deuda';

/**
 * Crea las tablas la primera vez que se abre la app.
 * Usa PRAGMA user_version para saber qué versión de la BD tiene el celular,
 * así en el futuro se pueden agregar migraciones sin perder datos.
 */
export async function migrarBaseDeDatos(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');

  const fila = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = fila?.user_version ?? 0;
  if (version >= VERSION_ACTUAL) return;

  if (version === 0) {
    await db.execAsync(`
      PRAGMA journal_mode = WAL;

      CREATE TABLE IF NOT EXISTS cuentas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        color TEXT NOT NULL,
        saldo_inicial INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS categorias (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        tipo TEXT NOT NULL CHECK (tipo IN ('gasto', 'ingreso'))
      );

      CREATE TABLE IF NOT EXISTS movimientos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cuenta_id INTEGER NOT NULL REFERENCES cuentas(id) ON DELETE CASCADE,
        categoria_id INTEGER REFERENCES categorias(id) ON DELETE SET NULL,
        tipo TEXT NOT NULL CHECK (tipo IN ('gasto', 'ingreso')),
        monto INTEGER NOT NULL CHECK (monto > 0),
        descripcion TEXT NOT NULL DEFAULT '',
        fecha TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_movimientos_cuenta ON movimientos(cuenta_id, fecha);
      CREATE INDEX IF NOT EXISTS idx_movimientos_fecha ON movimientos(fecha);

      CREATE TABLE IF NOT EXISTS deudas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        monto_total INTEGER NOT NULL CHECK (monto_total > 0),
        cuota INTEGER,
        dia_pago INTEGER CHECK (dia_pago BETWEEN 1 AND 31),
        fecha_fin TEXT
      );

      CREATE TABLE IF NOT EXISTS pagos_deuda (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        deuda_id INTEGER NOT NULL REFERENCES deudas(id) ON DELETE CASCADE,
        movimiento_id INTEGER REFERENCES movimientos(id) ON DELETE CASCADE,
        monto INTEGER NOT NULL CHECK (monto > 0),
        fecha TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_pagos_deuda ON pagos_deuda(deuda_id);

      INSERT INTO categorias (nombre, tipo) VALUES
        ('Comida', 'gasto'),
        ('Transporte', 'gasto'),
        ('Gasolina', 'gasto'),
        ('Servicios', 'gasto'),
        ('Otros', 'gasto'),
        ('${CATEGORIA_PAGO_DEUDA}', 'gasto'),
        ('Salario', 'ingreso'),
        ('Otros ingresos', 'ingreso');
    `);
  }

  await db.execAsync(`PRAGMA user_version = ${VERSION_ACTUAL}`);
}
