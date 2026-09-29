import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Deuda, Tarjeta } from '../db/deudas';
import { colores, fuentes } from '../theme';
import { formatoMesAnio, formatoPlata } from '../utils/formato';
import { EtiquetaFecha, estilosDeuda } from './TarjetaDeuda';

export const COLOR_TARJETA = '#1D3F8F';

function lineaCompra(c: Deuda): string {
  const partes = [];
  if (c.cuotasRestantes && c.cuota) {
    partes.push(`${c.cuotasRestantes} ${c.cuotasRestantes === 1 ? 'cuota' : 'cuotas'} de ${formatoPlata(c.cuota)}`);
  }
  if (c.fechaFin) partes.push(`termina ${formatoMesAnio(c.fechaFin).toLowerCase()}`);
  return partes.join(' · ');
}

type Props = {
  tarjeta: Tarjeta;
  destacada?: boolean;
  onPress: () => void;
};

/** La tarjeta de crédito como grupo dentro de la lista de deudas. */
export function ResumenTarjetaCredito({ tarjeta, destacada, onPress }: Props) {
  const activas = tarjeta.compras.filter((c) => c.pendiente > 0);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [estilosDeuda.tarjeta, destacada && estilosDeuda.destacada, { gap: 10, opacity: pressed ? 0.9 : 1 }]}
    >
      <View style={estilosDeuda.filaEntre}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
          <MaterialCommunityIcons name="credit-card-outline" size={20} color={COLOR_TARJETA} />
          <Text style={estilosDeuda.nombre} numberOfLines={1}>
            {tarjeta.nombre}
          </Text>
        </View>
        {tarjeta.proximoPago ? <EtiquetaFecha fecha={tarjeta.proximoPago} urgente={destacada} /> : null}
      </View>

      <View style={estilosDeuda.filaEntre}>
        <Text style={estilosDeuda.suave}>
          Debes <Text style={estilosDeuda.fuerte}>{formatoPlata(tarjeta.pendiente)}</Text>
        </Text>
        <Text style={estilosDeuda.suave}>Pago del mes {formatoPlata(tarjeta.pagoMes)}</Text>
      </View>

      {activas.length > 0 ? (
        <View style={estilos.compras}>
          {activas.map((c, i) => (
            <View key={c.id} style={[estilos.compra, i < activas.length - 1 && estilos.separador]}>
              <View style={{ flex: 1 }}>
                <Text style={estilos.nombreCompra}>{c.nombre}</Text>
                <Text style={estilos.detalleCompra}>{lineaCompra(c)}</Text>
              </View>
              <Text style={estilos.montoCompra}>{formatoPlata(c.pendiente)}</Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={estilosDeuda.suave}>No hay compras a cuotas pendientes.</Text>
      )}

      <Text style={estilos.ver}>Ver tarjeta ›</Text>
    </Pressable>
  );
}

/** Una compra a cuotas dentro del detalle de la tarjeta. */
export function FilaCompra({ compra, onLongPress }: { compra: Deuda; onLongPress?: () => void }) {
  const pagada = compra.pendiente <= 0;
  const cuotaActual = compra.cuotasPagadas !== null && compra.cuotasTotales ? Math.min(compra.cuotasPagadas + 1, compra.cuotasTotales) : null;
  return (
    <Pressable
      onLongPress={onLongPress}
      accessibilityHint="Mantén presionado para borrar"
      style={[estilosDeuda.tarjeta, pagada && { opacity: 0.6 }]}
    >
      <View style={estilosDeuda.filaEntre}>
        <Text style={estilosDeuda.nombre}>{compra.nombre}</Text>
        <Text style={[estilosDeuda.nombre, { flex: 0 }]}>{formatoPlata(compra.pendiente)}</Text>
      </View>
      <View style={estilosDeuda.filaEntre}>
        <Text style={estilosDeuda.suave}>
          {pagada ? 'Pagada' : cuotaActual ? `Vas en la cuota ${cuotaActual} de ${compra.cuotasTotales}` : ''}
        </Text>
        {compra.cuota && !pagada ? <Text style={estilosDeuda.suave}>{formatoPlata(compra.cuota)} cada mes</Text> : null}
      </View>
      <View style={estilosDeuda.pista}>
        <View style={[estilosDeuda.relleno, { width: `${Math.round(compra.progreso * 100)}%` }]} />
      </View>
      <Text style={[estilosDeuda.suave, { fontSize: 13 }]}>
        Compraste por {formatoPlata(compra.monto_total)}
        {compra.fechaFin && !pagada ? ` · terminas en ${formatoMesAnio(compra.fechaFin).toLowerCase()}` : ''}
      </Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  compras: { borderTopWidth: 1, borderTopColor: colores.pista },
  compra: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  separador: { borderBottomWidth: 1, borderBottomColor: colores.pista },
  nombreCompra: { fontFamily: fuentes.semi, fontSize: 14, color: colores.texto },
  detalleCompra: { fontFamily: fuentes.normal, fontSize: 12, color: colores.suave },
  montoCompra: { fontFamily: fuentes.negrita, fontSize: 14, color: colores.texto },
  ver: { fontFamily: fuentes.negrita, fontSize: 13, color: colores.verde },
});
