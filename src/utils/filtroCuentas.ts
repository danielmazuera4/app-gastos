import type { Cuenta } from '../db/cuentas';
import { agruparCuentas } from '../db/cuentas';
import type { TipoMovimiento } from '../db/movimientos';

/** 'todo', 'g:<grupo>' o 'c:<id de cuenta>' */
export type Filtro = string;

type Opcion = { clave: Filtro; texto: string };

/** Todo, luego los grupos (si hay más de uno) y luego cada cuenta. */
export function opcionesFiltro(cuentas: Cuenta[]): Opcion[] {
  const grupos = agruparCuentas(cuentas);
  return [
    { clave: 'todo', texto: 'Todo' },
    ...(grupos.length > 1 ? grupos.map((g) => ({ clave: `g:${g.nombre}`, texto: g.nombre })) : []),
    ...cuentas.map((c) => ({ clave: `c:${c.id}`, texto: c.nombre })),
  ];
}

/** Las cuentas que entran en el filtro; null = todas. */
export function cuentasDelFiltro(cuentas: Cuenta[], filtro: Filtro): Set<number> | null {
  if (filtro.startsWith('g:')) {
    const grupo = filtro.slice(2);
    return new Set(cuentas.filter((c) => c.grupo === grupo).map((c) => c.id));
  }
  if (filtro.startsWith('c:')) return new Set([Number(filtro.slice(2))]);
  return null;
}

/** Deja solo los movimientos de las cuentas del filtro. */
export function filtrarMovimientos<T extends { cuenta_id: number }>(movs: T[], cuentas: Cuenta[], filtro: Filtro): T[] {
  const ids = cuentasDelFiltro(cuentas, filtro);
  return ids ? movs.filter((m) => ids.has(m.cuenta_id)) : movs;
}

/** Si el filtro ya no existe (ej. se borró la cuenta), vuelve a "Todo". */
export function filtroValido(cuentas: Cuenta[], filtro: Filtro): Filtro {
  return opcionesFiltro(cuentas).some((o) => o.clave === filtro) ? filtro : 'todo';
}

export type MovimientoBasico = { cuenta_id: number; tipo: TipoMovimiento; monto: number };

/** Cuánto entró y salió de cada cuenta, para que no se mezclen. */
export function porCuenta(movs: MovimientoBasico[], cuentas: Cuenta[]) {
  return cuentas
    .map((c) => {
      const propios = movs.filter((m) => m.cuenta_id === c.id);
      const entro = propios.filter((m) => m.tipo === 'ingreso').reduce((s, m) => s + m.monto, 0);
      const salio = propios.filter((m) => m.tipo === 'gasto').reduce((s, m) => s + m.monto, 0);
      return { cuenta: c, entro, salio };
    })
    .filter((r) => r.entro > 0 || r.salio > 0);
}

