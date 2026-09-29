import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { COLOR_TARJETA, FilaCompra } from '../../src/components/TarjetaCredito';
import { eliminarDeuda, eliminarTarjeta, obtenerTarjeta, type Deuda, type Tarjeta } from '../../src/db/deudas';
import { colores, fuentes, radio } from '../../src/theme';
import { formatoFecha, formatoPlata } from '../../src/utils/formato';

export default function DetalleTarjeta() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tarjetaId = Number(id);
  const db = useSQLiteContext();
  const [tarjeta, setTarjeta] = useState<Tarjeta | null>(null);

  const cargar = useCallback(async () => {
    setTarjeta(await obtenerTarjeta(db, tarjetaId));
  }, [db, tarjetaId]);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar]),
  );

  if (!tarjeta) return <View style={estilos.pantalla} />;

  const borrarCompra = (c: Deuda) => {
    Alert.alert(`¿Borrar "${c.nombre}"?`, 'Se borra la compra y su historial. Lo que ya pagaste sigue descontado de tus cuentas.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await eliminarDeuda(db, c.id);
          cargar();
        },
      },
    ]);
  };

  const borrarTarjeta = () => {
    Alert.alert(`¿Borrar ${tarjeta.nombre}?`, 'Se borran la tarjeta y todas sus compras. No se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await eliminarTarjeta(db, tarjeta.id);
          router.back();
        },
      },
    ]);
  };

  return (
    <View style={estilos.pantalla}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: COLOR_TARJETA }}>
        <View style={estilos.cabecera}>
          <View style={estilos.barraSuperior}>
            <Pressable onPress={() => router.back()} accessibilityLabel="Volver" style={estilos.botonIcono}>
              <Ionicons name="chevron-back" size={24} color={colores.blanco} />
            </Pressable>
            <Text style={estilos.nombre} numberOfLines={1}>
              {tarjeta.nombre}
            </Text>
            <Pressable onPress={borrarTarjeta} accessibilityLabel="Borrar tarjeta" style={estilos.botonIcono}>
              <Ionicons name="trash-outline" size={20} color={colores.blanco} />
            </Pressable>
          </View>
          <View style={{ gap: 2 }}>
            <Text style={estilos.etiqueta}>Debes en total</Text>
            <Text style={estilos.total}>{formatoPlata(tarjeta.pendiente)}</Text>
          </View>
          <View style={estilos.fila}>
            <View style={estilos.dato}>
              <Text style={estilos.etiqueta}>Pago del mes</Text>
              <Text style={estilos.valorDato}>{formatoPlata(tarjeta.pagoMes)}</Text>
            </View>
            <View style={estilos.dato}>
              <Text style={estilos.etiqueta}>Fecha de pago</Text>
              <Text style={estilos.valorDato}>
                {tarjeta.proximoPago ? formatoFecha(tarjeta.proximoPago) : `Día ${tarjeta.dia_pago}`}
              </Text>
            </View>
          </View>
          <View style={estilos.fila}>
            <Pressable
              style={estilos.boton}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/deuda/nueva', params: { tarjeta: String(tarjeta.id) } })}
            >
              <Text style={[estilos.textoBoton, { color: COLOR_TARJETA }]}>+ Nueva compra</Text>
            </Pressable>
            <Pressable
              style={[estilos.boton, tarjeta.pendiente <= 0 && { opacity: 0.5 }]}
              accessibilityRole="button"
              disabled={tarjeta.pendiente <= 0}
              onPress={() => router.push({ pathname: '/deuda/nueva', params: { pagarTarjeta: String(tarjeta.id) } })}
            >
              <Text style={[estilos.textoBoton, { color: colores.verde }]}>Pagar tarjeta</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={estilos.lista}>
        <Text style={estilos.grupo}>COMPRAS A CUOTAS</Text>
        {tarjeta.compras.length === 0 ? (
          <Text style={[estilos.suave, { textAlign: 'center', marginTop: 12 }]}>
            Aún no hay compras. Agrega la primera con "+ Nueva compra".
          </Text>
        ) : (
          tarjeta.compras.map((c) => <FilaCompra key={c.id} compra={c} onLongPress={() => borrarCompra(c)} />)
        )}
        {tarjeta.compras.length > 0 ? (
          <Text style={[estilos.suave, { textAlign: 'center', fontSize: 13 }]}>
            Al pagar la tarjeta, el pago sale de la cuenta que escojas y se reparte entre las compras.
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  cabecera: { paddingHorizontal: 20, paddingBottom: 22, paddingTop: 8, gap: 14 },
  barraSuperior: { flexDirection: 'row', alignItems: 'center', marginHorizontal: -10 },
  botonIcono: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  nombre: { flex: 1, fontFamily: fuentes.negrita, fontSize: 18, color: colores.blanco },
  etiqueta: { fontFamily: fuentes.normal, fontSize: 12, color: colores.blanco, opacity: 0.9 },
  total: { fontFamily: fuentes.titulo, fontSize: 40, color: colores.blanco },
  fila: { flexDirection: 'row', gap: 10 },
  dato: { flex: 1, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  valorDato: { fontFamily: fuentes.negrita, fontSize: 16, color: colores.blanco },
  boton: {
    flex: 1,
    height: 48,
    borderRadius: radio.campo,
    backgroundColor: colores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoBoton: { fontFamily: fuentes.negrita, fontSize: 15 },
  lista: { padding: 20, paddingTop: 18, gap: 12 },
  grupo: { fontFamily: fuentes.negrita, fontSize: 13, color: colores.suave, letterSpacing: 0.6 },
  suave: { fontFamily: fuentes.normal, fontSize: 14, color: colores.suave },
});
