import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TarjetaDeuda } from '../../src/components/TarjetaDeuda';
import { eliminarDeuda, listarDeudas, resumirDeudas, type Deuda } from '../../src/db/deudas';
import { colores, fuentes, radio } from '../../src/theme';
import { formatoFecha, formatoMesAnio, formatoPlata } from '../../src/utils/formato';

export default function Deudas() {
  const db = useSQLiteContext();
  const [deudas, setDeudas] = useState<Deuda[]>([]);

  const cargar = useCallback(async () => {
    setDeudas(await listarDeudas(db));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar]),
  );

  const resumen = resumirDeudas(deudas);

  const confirmarBorrado = (d: Deuda) => {
    Alert.alert(
      `¿Borrar "${d.nombre}"?`,
      'Se borra la deuda y su historial de pagos. Lo que ya pagaste sigue descontado de tus cuentas.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar',
          style: 'destructive',
          onPress: async () => {
            await eliminarDeuda(db, d.id);
            cargar();
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView edges={['top']} style={estilos.pantalla}>
      <ScrollView contentContainerStyle={estilos.contenido}>
        <View style={estilos.encabezado}>
          <Text style={estilos.titulo}>Deudas</Text>
          <Pressable style={estilos.botonNueva} onPress={() => router.push('/deuda/nueva')} accessibilityRole="button">
            <Text style={estilos.textoNueva}>+ Nueva deuda</Text>
          </Pressable>
        </View>

        <View style={[estilos.tarjeta, { gap: 12 }]}>
          <View style={{ gap: 2 }}>
            <Text style={estilos.suave}>Debes en total</Text>
            <Text style={[estilos.total, { color: resumen.totalPendiente ? colores.rojo : colores.verde }]}>
              {formatoPlata(resumen.totalPendiente)}
            </Text>
          </View>
          <View style={estilos.fila}>
            <View style={estilos.dato}>
              <Text style={[estilos.suave, { fontSize: 12 }]}>Próximo pago</Text>
              <Text style={estilos.valorDato}>
                {resumen.proximo
                  ? `${formatoFecha(resumen.proximo.fecha)} · ${formatoPlata(resumen.proximo.monto)}`
                  : '—'}
              </Text>
            </View>
            <View style={estilos.dato}>
              <Text style={[estilos.suave, { fontSize: 12 }]}>Quedas libre en</Text>
              <Text style={estilos.valorDato}>
                {resumen.totalPendiente === 0 ? '¡Ya!' : resumen.libreEn ? formatoMesAnio(resumen.libreEn) : 'Sin fecha'}
              </Text>
            </View>
          </View>
        </View>

        {deudas.length === 0 ? (
          <Text style={[estilos.suave, { textAlign: 'center', marginTop: 12 }]}>
            No tienes deudas registradas. Agrega una con el botón de arriba.
          </Text>
        ) : (
          deudas.map((d) => (
            <TarjetaDeuda
              key={d.id}
              deuda={d}
              destacada={resumen.proximo?.deuda.id === d.id}
              onPagar={() => router.push({ pathname: '/deuda/nueva', params: { pagar: String(d.id) } })}
              onLongPress={() => confirmarBorrado(d)}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenido: { padding: 20, paddingTop: 16, gap: 12 },
  encabezado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titulo: { fontFamily: fuentes.titulo, fontSize: 28, color: colores.texto },
  botonNueva: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colores.texto, justifyContent: 'center' },
  textoNueva: { fontFamily: fuentes.negrita, fontSize: 14, color: colores.blanco },
  tarjeta: {
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 18,
    padding: 16,
  },
  total: { fontFamily: fuentes.titulo, fontSize: 34 },
  fila: { flexDirection: 'row', gap: 10 },
  dato: { flex: 1, backgroundColor: colores.fondo, borderRadius: radio.campo - 2, paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  valorDato: { fontFamily: fuentes.negrita, fontSize: 15, color: colores.texto },
  suave: { fontFamily: fuentes.normal, fontSize: 14, color: colores.suave },
});
