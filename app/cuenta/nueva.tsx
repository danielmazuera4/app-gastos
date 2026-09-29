import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Boton, Campo, Etiqueta } from '../../src/components/Formulario';
import { TarjetaCuenta } from '../../src/components/TarjetaCuenta';
import { crearCuenta } from '../../src/db/cuentas';
import { colores, coloresCuenta, fuentes } from '../../src/theme';
import { formatoPlata, parsearMonto } from '../../src/utils/formato';

export default function NuevaCuenta() {
  const db = useSQLiteContext();
  const [nombre, setNombre] = useState('');
  const [color, setColor] = useState(coloresCuenta[0]);
  const [saldo, setSaldo] = useState('');
  const [guardando, setGuardando] = useState(false);

  const saldoInicial = parsearMonto(saldo);

  const guardar = async () => {
    if (!nombre.trim()) return Alert.alert('Falta el nombre', 'Ponle un nombre a la cuenta, por ejemplo BBVA o Nequi.');
    setGuardando(true);
    try {
      await crearCuenta(db, { nombre, color, saldoInicial });
      router.back();
    } catch (e) {
      setGuardando(false);
      Alert.alert('No se pudo guardar', String(e));
    }
  };

  return (
    <SafeAreaView style={estilos.pantalla}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
          <View style={estilos.encabezado}>
            <Text style={estilos.titulo}>Nueva cuenta</Text>
            <Pressable onPress={() => router.back()} accessibilityLabel="Cerrar" style={estilos.cerrar}>
              <Ionicons name="close" size={24} color={colores.texto} />
            </Pressable>
          </View>

          <TarjetaCuenta
            cuenta={{ id: 0, nombre: nombre.trim() || 'Nombre de la cuenta', color, saldo_inicial: saldoInicial, saldo: saldoInicial }}
          />

          <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} placeholder="BBVA, Nequi, Efectivo…" autoFocus />

          <Campo
            etiqueta="¿Cuánto tienes hoy?"
            value={saldoInicial ? formatoPlata(saldoInicial) : ''}
            onChangeText={setSaldo}
            placeholder="$0"
            keyboardType="number-pad"
            ayuda="Es el saldo con el que arranca. Después se suma y resta con cada movimiento."
          />

          <View style={{ gap: 8 }}>
            <Etiqueta>Color de la tarjeta</Etiqueta>
            <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
              {coloresCuenta.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setColor(c)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: color === c }}
                  accessibilityLabel={`Color ${c}`}
                  style={[estilos.color, { backgroundColor: c }, color === c && estilos.colorActivo]}
                >
                  {color === c ? <Ionicons name="checkmark" size={22} color={colores.blanco} /> : null}
                </Pressable>
              ))}
            </View>
          </View>

          <Boton titulo={guardando ? 'Guardando…' : 'Crear cuenta'} onPress={guardar} deshabilitado={guardando} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenido: { padding: 20, gap: 18, paddingBottom: 40 },
  encabezado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titulo: { fontFamily: fuentes.titulo, fontSize: 24, color: colores.texto },
  cerrar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  color: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  colorActivo: { borderWidth: 3, borderColor: colores.fondo, outlineWidth: 2, outlineColor: colores.texto },
});
