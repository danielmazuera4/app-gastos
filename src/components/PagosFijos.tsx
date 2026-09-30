import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { resumirPagosFijos, type PagoFijo } from '../db/pagosFijos';
import { colores, fuentes, radio } from '../theme';
import { diasHasta, formatoFecha, formatoPlata, hoyISO, nombreMes, textoFrecuencia, ultimoDiaDelMes } from '../utils/formato';
import { textoVencimiento } from './TarjetaDeuda';

type Props = {
  pagos: PagoFijo[];
  onPagar: (p: PagoFijo) => void;
  onBorrar: (p: PagoFijo) => void;
};

function detalle(p: PagoFijo): string {
  return [textoFrecuencia(p.dia_pago, p.frecuencia, p.mes_pago), p.categoria, p.cuenta].filter(Boolean).join(' · ');
}

/** Sección "Pagos fijos" dentro de la pestaña Deudas. */
export function ListaPagosFijos({ pagos, onPagar, onBorrar }: Props) {
  const hoy = hoyISO();
  const [anio, mes] = hoy.split('-').map(Number);
  const finMes = `${hoy.slice(0, 7)}-${String(ultimoDiaDelMes(anio, mes - 1)).padStart(2, '0')}`;
  const { pagado, falta } = resumirPagosFijos(pagos);
  const total = pagado + falta;

  const pendientes = pagos.filter((p) => {
    if (!p.pendiente) return false;
    if (p.frecuencia === 'anual') return p.atrasado || diasHasta(p.pendiente) <= 30;
    return p.pendiente <= finMes || p.pagadosMes.length === 0;
  });
  const pagados = pagos.filter((p) => p.pagadosMes.length > 0);
  const anuales = pagos.filter((p) => p.frecuencia === 'anual' && !pendientes.includes(p) && p.pagadosMes.length === 0);

  if (pagos.length === 0) {
    return (
      <Text style={[estilos.suave, { textAlign: 'center', marginTop: 12 }]}>
        Aquí van el arriendo, el plan del celular, las suscripciones… Agrega el primero con el botón de arriba.
      </Text>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <View style={[estilos.tarjeta, { padding: 16, gap: 12 }]}>
        <View style={{ gap: 2 }}>
          <Text style={estilos.suave}>Pagos fijos de {nombreMes(anio, mes - 1).split(' ')[0].toLowerCase()}</Text>
          <Text style={estilos.total}>{formatoPlata(total)}</Text>
        </View>
        <View style={estilos.pista}>
          <View style={[estilos.relleno, { width: `${total > 0 ? Math.round((pagado / total) * 100) : 0}%` }]} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={estilos.dato}>
            <Text style={[estilos.suave, { fontSize: 12 }]}>Ya pagaste</Text>
            <Text style={[estilos.valorDato, { color: colores.verde }]}>{formatoPlata(pagado)}</Text>
          </View>
          <View style={estilos.dato}>
            <Text style={[estilos.suave, { fontSize: 12 }]}>Te falta</Text>
            <Text style={[estilos.valorDato, { color: falta > 0 ? colores.rojo : colores.verde }]}>{formatoPlata(falta)}</Text>
          </View>
        </View>
      </View>

      {pendientes.length > 0 ? <Text style={estilos.seccion}>PENDIENTES</Text> : null}
      {pendientes.map((p) => {
        const urgente = p.atrasado || diasHasta(p.pendiente!) <= 3;
        return (
          <Pressable
            key={`pend-${p.id}`}
            onLongPress={() => onBorrar(p)}
            accessibilityHint="Mantén presionado para borrar"
            style={[estilos.tarjeta, { paddingHorizontal: 16, paddingVertical: 14, gap: 8 }, urgente && estilos.urgente]}
          >
            <View style={estilos.filaEntre}>
              <Text style={estilos.nombre} numberOfLines={1}>
                {p.nombre}
              </Text>
              <Text style={[estilos.etiqueta, urgente ? estilos.etiquetaUrgente : estilos.etiquetaNormal]}>
                {p.atrasado ? `Atrasado · ${formatoFecha(p.pendiente!)}` : urgente ? textoVencimiento(p.pendiente!) : formatoFecha(p.pendiente!)}
              </Text>
            </View>
            <View style={estilos.filaEntre}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={estilos.monto}>{formatoPlata(p.monto)}</Text>
                <Text style={[estilos.suave, { fontSize: 13 }]}>{detalle(p)}</Text>
              </View>
              <Pressable onPress={() => onPagar(p)} style={estilos.botonPagar} accessibilityRole="button">
                <Text style={estilos.textoPagar}>Pagar</Text>
              </Pressable>
            </View>
          </Pressable>
        );
      })}

      {pagados.length > 0 ? <Text style={estilos.seccion}>PAGADOS ESTE MES</Text> : null}
      {pagados.length > 0 ? (
        <View style={[estilos.tarjeta, { overflow: 'hidden' }]}>
          {pagados.map((p, i) => (
            <Pressable
              key={`pag-${p.id}`}
              onLongPress={() => onBorrar(p)}
              style={[estilos.fila, i < pagados.length - 1 && estilos.separador]}
            >
              <View style={[estilos.icono, { backgroundColor: colores.verdeSuave }]}>
                <Ionicons name="checkmark" size={20} color={colores.verde} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={estilos.tituloFila}>{p.nombre}</Text>
                <Text style={[estilos.suave, { fontSize: 13 }]}>
                  Pagado el {formatoFecha(p.pagadosMes[0].fecha)}
                  {p.pendiente ? ` · próximo ${formatoFecha(p.pendiente)}` : ''}
                </Text>
              </View>
              <Text style={estilos.tituloFila}>{formatoPlata(p.pagadosMes.reduce((s, r) => s + r.monto, 0))}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {anuales.length > 0 ? <Text style={estilos.seccion}>ANUALES</Text> : null}
      {anuales.length > 0 ? (
        <View style={[estilos.tarjeta, { overflow: 'hidden' }]}>
          {anuales.map((p, i) => (
            <Pressable
              key={`an-${p.id}`}
              onLongPress={() => onBorrar(p)}
              style={[estilos.fila, i < anuales.length - 1 && estilos.separador]}
            >
              <View style={[estilos.icono, { backgroundColor: colores.pista }]}>
                <Ionicons name="calendar-outline" size={18} color="#3F433E" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={estilos.tituloFila}>{p.nombre}</Text>
                <Text style={[estilos.suave, { fontSize: 13 }]}>
                  {['Cada año', p.pendiente ? formatoFecha(p.pendiente) : null, p.categoria].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <Text style={estilos.tituloFila}>{formatoPlata(p.monto)}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <Text style={[estilos.suave, { textAlign: 'center', fontSize: 13 }]}>
        Los pagos fijos no suman en "Debes en total". Te avisan igual que las deudas. Mantén presionado uno para borrarlo.
      </Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.tarjeta,
  },
  urgente: { borderWidth: 2, borderColor: colores.rojo },
  suave: { fontFamily: fuentes.normal, fontSize: 14, color: colores.suave },
  total: { fontFamily: fuentes.titulo, fontSize: 34, color: colores.texto },
  pista: { height: 8, borderRadius: 4, backgroundColor: colores.pista, overflow: 'hidden' },
  relleno: { height: 8, borderRadius: 4, backgroundColor: colores.verde },
  dato: { flex: 1, backgroundColor: colores.fondo, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  valorDato: { fontFamily: fuentes.negrita, fontSize: 15, color: colores.texto },
  seccion: { fontFamily: fuentes.negrita, fontSize: 13, color: colores.suave, letterSpacing: 0.6, marginTop: 4 },
  filaEntre: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  nombre: { flex: 1, fontFamily: fuentes.negrita, fontSize: 16, color: colores.texto },
  monto: { fontFamily: fuentes.negrita, fontSize: 18, color: colores.texto },
  etiqueta: { fontFamily: fuentes.negrita, fontSize: 12, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  etiquetaUrgente: { color: colores.blanco, backgroundColor: colores.rojo },
  etiquetaNormal: { color: '#3F433E', backgroundColor: colores.pista },
  botonPagar: { minHeight: 44, paddingHorizontal: 16, borderRadius: 10, backgroundColor: colores.verde, justifyContent: 'center' },
  textoPagar: { fontFamily: fuentes.negrita, fontSize: 14, color: colores.blanco },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  separador: { borderBottomWidth: 1, borderBottomColor: colores.pista },
  icono: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  tituloFila: { fontFamily: fuentes.semi, fontSize: 15, color: colores.texto },
});
