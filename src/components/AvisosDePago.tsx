import { addDatabaseChangeListener, useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { avisosDisponibles, configurarNotificaciones, pedirPermiso, reprogramarAvisos } from '../notificaciones';

const TABLAS_QUE_AFECTAN = new Set(['deudas', 'pagos_deuda', 'tarjetas', 'movimientos', 'pagos_fijos', 'pagos_fijos_registro']);

/**
 * No dibuja nada: al abrir la app pide el permiso y programa los avisos de pago,
 * y los vuelve a programar cuando la app vuelve al frente o cambian deudas y pagos.
 */
export function AvisosDePago() {
  const db = useSQLiteContext();

  useEffect(() => {
    // En Expo Go no hay notificaciones (ver src/notificaciones/index.ts).
    if (!avisosDisponibles) return;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const programar = () => {
      clearTimeout(espera);
      espera = setTimeout(() => {
        reprogramarAvisos(db).catch((e) => console.warn('No se pudieron programar los avisos', e));
      }, 1500);
    };

    (async () => {
      await configurarNotificaciones();
      await pedirPermiso();
      programar();
    })().catch((e) => console.warn('No se pudieron configurar las notificaciones', e));

    const cambios = addDatabaseChangeListener((e) => {
      if (TABLAS_QUE_AFECTAN.has(e.tableName)) programar();
    });
    const estado = AppState.addEventListener('change', (s) => {
      if (s === 'active') programar();
    });

    return () => {
      clearTimeout(espera);
      cambios.remove();
      estado.remove();
    };
  }, [db]);

  return null;
}
