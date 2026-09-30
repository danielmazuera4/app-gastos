import { useLocalSearchParams } from 'expo-router';

import {
  CrearDeudaOTarjeta,
  NuevaCompra,
  NuevoPagoFijo,
  PagarPagoFijo,
  PagarTarjeta,
  RegistrarPago,
} from '../../src/components/FormulariosDeuda';

/**
 * Una sola ruta para todos los formularios de deudas:
 * - sin parámetros → crear deuda o tarjeta de crédito
 * - ?pagar=<id> → pago a una deuda
 * - ?tarjeta=<id> → nueva compra a cuotas en esa tarjeta
 * - ?pagarTarjeta=<id> → pago de la tarjeta
 * - ?fijo=nuevo → nuevo pago fijo (arriendo, plan, suscripción…)
 * - ?pagarFijo=<id> → registrar el pago de un pago fijo
 */
export default function DeudaNueva() {
  const { pagar, tarjeta, pagarTarjeta, fijo, pagarFijo } = useLocalSearchParams<{
    pagar?: string;
    tarjeta?: string;
    pagarTarjeta?: string;
    fijo?: string;
    pagarFijo?: string;
  }>();

  if (pagar) return <RegistrarPago deudaId={Number(pagar)} />;
  if (tarjeta) return <NuevaCompra tarjetaId={Number(tarjeta)} />;
  if (pagarTarjeta) return <PagarTarjeta tarjetaId={Number(pagarTarjeta)} />;
  if (fijo) return <NuevoPagoFijo />;
  if (pagarFijo) return <PagarPagoFijo pagoFijoId={Number(pagarFijo)} />;
  return <CrearDeudaOTarjeta />;
}
