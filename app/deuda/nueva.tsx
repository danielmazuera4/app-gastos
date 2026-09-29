import { useLocalSearchParams } from 'expo-router';

import {
  CrearDeudaOTarjeta,
  NuevaCompra,
  PagarTarjeta,
  RegistrarPago,
} from '../../src/components/FormulariosDeuda';

/**
 * Una sola ruta para todos los formularios de deudas:
 * - sin parámetros → crear deuda o tarjeta de crédito
 * - ?pagar=<id> → pago a una deuda
 * - ?tarjeta=<id> → nueva compra a cuotas en esa tarjeta
 * - ?pagarTarjeta=<id> → pago de la tarjeta
 */
export default function DeudaNueva() {
  const { pagar, tarjeta, pagarTarjeta } = useLocalSearchParams<{
    pagar?: string;
    tarjeta?: string;
    pagarTarjeta?: string;
  }>();

  if (pagar) return <RegistrarPago deudaId={Number(pagar)} />;
  if (tarjeta) return <NuevaCompra tarjetaId={Number(tarjeta)} />;
  if (pagarTarjeta) return <PagarTarjeta tarjetaId={Number(pagarTarjeta)} />;
  return <CrearDeudaOTarjeta />;
}
