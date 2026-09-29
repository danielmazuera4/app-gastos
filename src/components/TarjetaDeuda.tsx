import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Deuda } from '../db/deudas';
import { colores, fuentes, radio } from '../theme';
import { diasHasta, formatoFecha, formatoMesAnio, formatoPlata, textoFrecuencia } from '../utils/formato';

type Props = {
  deuda: Deuda;
  /** Resalta la deuda con el pago más cercano. */
  destacada?: boolean;
  onPagar?: () => void;
  onLongPress?: () => void;
};

export function textoVencimiento(fecha: string): string {
  const dias = diasHasta(fecha);
  if (dias === 0) return 'Vence hoy';
  if (dias === 1) return 'Vence mañana';
  if (dias <= 7) return `Vence en ${dias} días`;
  return formatoFecha(fecha);
}

/** Etiqueta con la fecha del próximo pago; roja si es el más cercano. */
export function EtiquetaFecha({ fecha, urgente }: { fecha: string; urgente?: boolean }) {
  return (
    <Text style={[estilos.etiqueta, urgente ? estilos.etiquetaUrgente : estilos.etiquetaNormal]}>
      {urgente ? textoVencimiento(fecha) : formatoFecha(fecha)}
    </Text>
  );
}

export function TarjetaDeuda({ deuda, destacada, onPagar, onLongPress }: Props) {
  const pagada = deuda.pendiente <= 0;

  const detalle = pagada
    ? 'Pagada'
    : deuda.cuotasRestantes && deuda.cuota
      ? `${deuda.cuotasRestantes} ${deuda.cuotasRestantes === 1 ? 'cuota' : 'cuotas'} de ${formatoPlata(deuda.cuota)}`
      : 'Sin cuotas fijas';

  const pie = pagada
    ? ''
    : [
        deuda.dia_pago ? textoFrecuencia(deuda.dia_pago, deuda.frecuencia) : null,
        deuda.fechaFin ? `termina ${formatoMesAnio(deuda.fechaFin).toLowerCase()}` : null,
      ]
        .filter(Boolean)
        .join(' · ');

  return (
    <Pressable
      onLongPress={onLongPress}
      accessibilityHint="Mantén presionado para borrar"
      style={[estilos.tarjeta, destacada && estilos.destacada, pagada && { opacity: 0.6 }]}
    >
      <View style={estilos.filaEntre}>
        <Text style={estilos.nombre} numberOfLines={1}>
          {deuda.nombre}
        </Text>
        {deuda.proximoPago && !pagada ? <EtiquetaFecha fecha={deuda.proximoPago} urgente={destacada} /> : null}
      </View>

      <View style={estilos.filaEntre}>
        <Text style={estilos.suave}>
          Faltan <Text style={estilos.fuerte}>{formatoPlata(deuda.pendiente)}</Text>
        </Text>
        <Text style={estilos.suave}>{detalle}</Text>
      </View>

      <View style={estilos.pista}>
        <View style={[estilos.relleno, { width: `${Math.round(deuda.progreso * 100)}%` }]} />
      </View>

      {(pie || (!pagada && onPagar)) && (
        <View style={estilos.filaEntre}>
          <Text style={[estilos.suave, { fontSize: 13, flex: 1 }]}>{pie}</Text>
          {!pagada && onPagar ? (
            <Pressable onPress={onPagar} style={estilos.botonPagar} accessibilityRole="button">
              <Text style={estilos.textoPagar}>Pagar</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

export const estilosDeuda = StyleSheet.create({
  tarjeta: {
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.tarjeta,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
  },
  destacada: { borderWidth: 2, borderColor: colores.rojo },
  filaEntre: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  nombre: { flex: 1, fontFamily: fuentes.negrita, fontSize: 16, color: colores.texto },
  etiqueta: { fontFamily: fuentes.negrita, fontSize: 12, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  etiquetaUrgente: { color: colores.blanco, backgroundColor: colores.rojo },
  etiquetaNormal: { color: '#3F433E', backgroundColor: colores.pista },
  suave: { fontFamily: fuentes.normal, fontSize: 14, color: colores.suave },
  fuerte: { fontFamily: fuentes.negrita, color: colores.texto },
  pista: { height: 8, borderRadius: 4, backgroundColor: colores.pista, overflow: 'hidden' },
  relleno: { height: 8, borderRadius: 4, backgroundColor: colores.verde },
  botonPagar: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colores.verde,
    borderRadius: 10,
    justifyContent: 'center',
  },
  textoPagar: { fontFamily: fuentes.negrita, fontSize: 13, color: colores.verde },
});

const estilos = estilosDeuda;
