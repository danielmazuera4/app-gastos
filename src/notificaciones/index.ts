import { isRunningInExpoGo } from 'expo';
import type * as ModuloNotificaciones from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { listarDeudasYTarjetas } from '../db/deudas';
import { listarPagosFijos } from '../db/pagosFijos';
import { planDeAvisos, type Obligacion } from './plan';

const CANAL = 'pagos';

/**
 * Expo Go (desde el SDK 53) no permite cargar expo-notifications en Android: al importarlo
 * la app se cae. Por eso se carga solo cuando hace falta y nunca dentro de Expo Go.
 * En el APK (o un development build) los avisos funcionan normal.
 */
export const avisosDisponibles = !isRunningInExpoGo();

function notificaciones(): typeof ModuloNotificaciones {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-notifications');
}

/** Muestra los avisos aunque la app esté abierta y crea el canal de Android. */
export async function configurarNotificaciones(): Promise<void> {
  if (!avisosDisponibles) return;
  const Notifications = notificaciones();
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CANAL, {
      name: 'Recordatorios de pagos',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
}

/** Pide el permiso de notificaciones la primera vez. Devuelve si quedó concedido. */
export async function pedirPermiso(): Promise<boolean> {
  if (!avisosDisponibles) return false;
  const Notifications = notificaciones();
  const actual = await Notifications.getPermissionsAsync();
  if (actual.granted) return true;
  if (!actual.canAskAgain) return false;
  const respuesta = await Notifications.requestPermissionsAsync();
  return respuesta.granted;
}

/** Arma la lista de deudas y tarjetas con sus pagos reales, lista para planear los avisos. */
async function leerObligaciones(db: SQLiteDatabase): Promise<Obligacion[]> {
  const [{ deudas, tarjetas }, pagos, fijos] = await Promise.all([
    listarDeudasYTarjetas(db),
    db.getAllAsync<{ deuda_id: number; monto: number; fecha: string }>(
      'SELECT deuda_id, monto, fecha FROM pagos_deuda WHERE movimiento_id IS NOT NULL',
    ),
    listarPagosFijos(db),
  ]);
  const pagosDe = (ids: number[]) => pagos.filter((p) => ids.includes(p.deuda_id));

  const obligaciones: Obligacion[] = [];
  for (const d of deudas) {
    if (!d.dia_pago || d.pendiente <= 0) continue;
    obligaciones.push({
      nombre: d.nombre,
      diaPago: d.dia_pago,
      frecuencia: d.frecuencia,
      cuota: d.cuota,
      pendiente: d.pendiente,
      pagos: pagosDe([d.id]),
      creada: d.creada,
    });
  }
  for (const t of tarjetas) {
    if (t.pendiente <= 0) continue;
    obligaciones.push({
      nombre: t.nombre,
      diaPago: t.dia_pago,
      frecuencia: 'mensual',
      cuota: t.pagoMes,
      pendiente: t.pendiente,
      pagos: pagosDe(t.compras.map((c) => c.id)),
      creada: t.creada,
    });
  }
  for (const f of fijos) {
    // Un pago fijo nunca se termina: se modela como una "deuda" que no se acaba.
    obligaciones.push({
      nombre: f.nombre,
      diaPago: f.dia_pago,
      frecuencia: f.frecuencia,
      mesPago: f.mes_pago,
      cuota: f.monto,
      pendiente: f.monto * 1000,
      pagos: f.registros.map((r) => ({ fecha: r.fecha, monto: r.monto })),
      creada: f.creada,
    });
  }
  return obligaciones;
}

let cola: Promise<void> = Promise.resolve();

/**
 * Borra los avisos programados y los vuelve a crear con los datos actuales.
 * Se llama al abrir la app y cada vez que cambian las deudas o los pagos.
 * Las llamadas se encadenan para que dos reprogramaciones no se crucen.
 */
export function reprogramarAvisos(db: SQLiteDatabase): Promise<void> {
  cola = cola
    .catch(() => undefined)
    .then(async () => {
      if (!avisosDisponibles) return;
      const Notifications = notificaciones();
      const permiso = await Notifications.getPermissionsAsync();
      if (!permiso.granted) return;

      const avisos = planDeAvisos(await leerObligaciones(db));
      await Notifications.cancelAllScheduledNotificationsAsync();
      for (const a of avisos) {
        await Notifications.scheduleNotificationAsync({
          content: { title: a.titulo, body: a.cuerpo },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: a.fecha, channelId: CANAL },
        });
      }
    });
  return cola;
}
