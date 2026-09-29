import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FilaMovimiento } from '../../src/components/FilaMovimiento';
import { eliminarCuenta, obtenerCuenta, type Cuenta } from '../../src/db/cuentas';
import { eliminarMovimiento, listarMovimientosDeCuenta, type Movimiento } from '../../src/db/movimientos';
import { colores, fuentes, radio } from '../../src/theme';
import { fechaRelativa, formatoPlata, formatoPlataConSigno } from '../../src/utils/formato';

export default function DetalleCuenta() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cuentaId = Number(id);
  const db = useSQLiteContext();
  const [cuenta, setCuenta] = useState<Cuenta | null>(null);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);

  const cargar = useCallback(async () => {
    const [c, m] = await Promise.all([obtenerCuenta(db, cuentaId), listarMovimientosDeCuenta(db, cuentaId)]);
    setCuenta(c);
    setMovimientos(m);
  }, [db, cuentaId]);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar]),
  );

  /** Agrupa los movimientos por fecha: Hoy, Ayer, 25 sep… */
  const grupos = useMemo(() => {
    const mapa = new Map<string, Movimiento[]>();
    for (const m of movimientos) {
      const lista = mapa.get(m.fecha) ?? [];
      lista.push(m);
      mapa.set(m.fecha, lista);
    }
    return [...mapa.entries()];
  }, [movimientos]);

  const borrarMovimiento = (m: Movimiento) => {
    Alert.alert(
      '¿Borrar este movimiento?',
      `${m.descripcion || m.categoria || 'Movimiento'} · ${formatoPlataConSigno(m.monto, m.tipo)}\nEl saldo se ajusta solo.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar',
          style: 'destructive',
          onPress: async () => {
            await eliminarMovimiento(db, m.id);
            cargar();
          },
        },
      ],
    );
  };

  const borrarCuenta = () => {
    if (!cuenta) return;
    Alert.alert(`¿Borrar ${cuenta.nombre}?`, 'Se borran la cuenta y todos sus movimientos. No se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await eliminarCuenta(db, cuenta.id);
          router.back();
        },
      },
    ]);
  };

  if (!cuenta) {
    return <View style={{ flex: 1, backgroundColor: colores.fondo }} />;
  }

  const irAMovimiento = (tipo: 'ingreso' | 'gasto') =>
    router.push({ pathname: '/movimiento/nuevo', params: { cuenta: String(cuenta.id), tipo } });

  return (
    <View style={estilos.pantalla}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: cuenta.color }}>
        <View style={estilos.cabecera}>
          <View style={estilos.barraSuperior}>
            <Pressable onPress={() => router.back()} accessibilityLabel="Volver" style={estilos.botonIcono}>
              <Ionicons name="chevron-back" size={24} color={colores.blanco} />
            </Pressable>
            <Text style={estilos.nombre}>{cuenta.nombre}</Text>
            <Pressable onPress={borrarCuenta} accessibilityLabel="Borrar cuenta" style={estilos.botonIcono}>
              <Ionicons name="trash-outline" size={20} color={colores.blanco} />
            </Pressable>
          </View>
          <View style={{ gap: 2 }}>
            <Text style={estilos.etiqueta}>Saldo actual</Text>
            <Text style={estilos.saldo}>{formatoPlata(cuenta.saldo)}</Text>
          </View>
          <View style={estilos.botones}>
            <Pressable style={estilos.boton} onPress={() => irAMovimiento('ingreso')} accessibilityRole="button">
              <Ionicons name="add" size={18} color={colores.verde} />
              <Text style={[estilos.textoBoton, { color: colores.verde }]}>Añadir saldo</Text>
            </Pressable>
            <Pressable style={estilos.boton} onPress={() => irAMovimiento('gasto')} accessibilityRole="button">
              <Ionicons name="remove" size={18} color={colores.rojo} />
              <Text style={[estilos.textoBoton, { color: colores.rojo }]}>Registrar gasto</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={estilos.lista}>
        {grupos.length === 0 ? (
          <Text style={[estilos.grupo, { textAlign: 'center', marginTop: 20, letterSpacing: 0 }]}>
            Todavía no hay movimientos en esta cuenta.
          </Text>
        ) : (
          grupos.map(([fecha, lista]) => (
            <View key={fecha} style={{ gap: 10 }}>
              <Text style={estilos.grupo}>{fechaRelativa(fecha).toUpperCase()}</Text>
              <View style={estilos.tarjeta}>
                {lista.map((m, i) => (
                  <FilaMovimiento
                    key={m.id}
                    movimiento={m}
                    ultimo={i === lista.length - 1}
                    onLongPress={() => borrarMovimiento(m)}
                  />
                ))}
              </View>
            </View>
          ))
        )}
        {grupos.length > 0 ? (
          <Text style={[estilos.grupo, { textAlign: 'center', letterSpacing: 0, fontFamily: fuentes.normal }]}>
            Mantén presionado un movimiento para borrarlo.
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
  etiqueta: { fontFamily: fuentes.normal, fontSize: 13, color: colores.blanco, opacity: 0.9 },
  saldo: { fontFamily: fuentes.titulo, fontSize: 40, color: colores.blanco },
  botones: { flexDirection: 'row', gap: 10 },
  boton: {
    flex: 1,
    height: 48,
    borderRadius: radio.campo,
    backgroundColor: colores.superficie,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  textoBoton: { fontFamily: fuentes.negrita, fontSize: 15 },
  lista: { padding: 20, paddingTop: 18, gap: 16 },
  grupo: { fontFamily: fuentes.negrita, fontSize: 13, color: colores.suave, letterSpacing: 0.6 },
  tarjeta: {
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.tarjeta,
    overflow: 'hidden',
  },
});
