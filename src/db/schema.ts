import type { SQLiteDatabase } from 'expo-sqlite';

const VERSION_ACTUAL = 4;

/** Categoría que se usa automáticamente al pagar una deuda o la tarjeta. */
export const CATEGORIA_PAGO_DEUDA = 'Pago de deuda';

/** Grupo por defecto de las cuentas. */
export const GRUPO_POR_DEFECTO = 'Personal';

/**
 * Crea y actualiza las tablas.
 * PRAGMA user_version guarda la versión de la BD que tiene el celular; cada bloque
 * `if (version < N)` es una migración, así una app ya instalada se actualiza sin perder datos.
 */
export async function migrarBaseDeDatos(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');

  const fila = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = fila?.user_version ?? 0;
  if (version >= VERSION_ACTUAL) return;

  if (version < 1) {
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

  if (version < 2) {
    // Grupos de cuentas (Personal, el emprendimiento…), tarjetas de crédito
    // con compras a cuotas y frecuencia de pago de las deudas.
    await db.execAsync(`
      ALTER TABLE cuentas ADD COLUMN grupo TEXT NOT NULL DEFAULT '${GRUPO_POR_DEFECTO}';

      CREATE TABLE IF NOT EXISTS tarjetas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        dia_pago INTEGER NOT NULL CHECK (dia_pago BETWEEN 1 AND 31)
      );

      ALTER TABLE deudas ADD COLUMN frecuencia TEXT NOT NULL DEFAULT 'mensual'
        CHECK (frecuencia IN ('mensual', 'quincenal'));
      ALTER TABLE deudas ADD COLUMN tarjeta_id INTEGER REFERENCES tarjetas(id) ON DELETE CASCADE;
      CREATE INDEX IF NOT EXISTS idx_deudas_tarjeta ON deudas(tarjeta_id);

      INSERT INTO categorias (nombre, tipo)
        SELECT 'Vivienda', 'gasto' WHERE NOT EXISTS (SELECT 1 FROM categorias WHERE nombre = 'Vivienda' AND tipo = 'gasto');
      INSERT INTO categorias (nombre, tipo)
        SELECT 'Inversión', 'gasto' WHERE NOT EXISTS (SELECT 1 FROM categorias WHERE nombre = 'Inversión' AND tipo = 'gasto');
    `);
  }

  if (version < 3) {
    // Fecha de creación, para saber desde cuándo revisar cuotas atrasadas en los avisos.
    await db.execAsync(`
      ALTER TABLE deudas ADD COLUMN creada TEXT;
      ALTER TABLE tarjetas ADD COLUMN creada TEXT;
    `);
  }

  if (version < 4) {
    // Pagos fijos: arriendo, plan del celular, suscripciones… Se repiten siempre y no son deuda.
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS pagos_fijos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        monto INTEGER NOT NULL CHECK (monto > 0),
        frecuencia TEXT NOT NULL CHECK (frecuencia IN ('mensual', 'quincenal', 'anual')),
        dia_pago INTEGER NOT NULL CHECK (dia_pago BETWEEN 1 AND 31),
        mes_pago INTEGER CHECK (mes_pago BETWEEN 1 AND 12),
        categoria_id INTEGER REFERENCES categorias(id) ON DELETE SET NULL,
        cuenta_id INTEGER REFERENCES cuentas(id) ON DELETE SET NULL,
        creada TEXT NOT NULL
      );

      -- Cada pago hecho: qué vencimiento cubre (periodo) y el gasto que se creó en la cuenta.
      CREATE TABLE IF NOT EXISTS pagos_fijos_registro (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pago_fijo_id INTEGER NOT NULL REFERENCES pagos_fijos(id) ON DELETE CASCADE,
        movimiento_id INTEGER NOT NULL REFERENCES movimientos(id) ON DELETE CASCADE,
        periodo TEXT NOT NULL,
        fecha TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_pagos_fijos_registro ON pagos_fijos_registro(pago_fijo_id);

      INSERT INTO categorias (nombre, tipo)
        SELECT 'Suscripciones', 'gasto' WHERE NOT EXISTS (SELECT 1 FROM categorias WHERE nombre = 'Suscripciones' AND tipo = 'gasto');
    `);
  }

  await db.execAsync(`PRAGMA user_version = ${VERSION_ACTUAL}`);
}
