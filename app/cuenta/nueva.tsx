import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Boton, Campo, Chip, Etiqueta } from '../../src/components/Formulario';
import { TarjetaCuenta } from '../../src/components/TarjetaCuenta';
import { crearCuenta, listarGrupos } from '../../src/db/cuentas';
import { GRUPO_POR_DEFECTO } from '../../src/db/schema';
import { colores, coloresCuenta, fuentes } from '../../src/theme';
import { formatoPlata, parsearMonto } from '../../src/utils/formato';

export default function NuevaCuenta() {
  const db = useSQLiteContext();
  const [nombre, setNombre] = useState('');
  const [color, setColor] = useState(coloresCuenta[0]);
  const [saldo, setSaldo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [grupos, setGrupos] = useState<string[]>([GRUPO_POR_DEFECTO]);
  const [grupo, setGrupo] = useState(GRUPO_POR_DEFECTO);
  const [nuevoGrupo, setNuevoGrupo] = useState<string | null>(null);

  useEffect(() => {
    listarGrupos(db).then(setGrupos);
  }, [db]);

  const agregarGrupo = () => {
    const nombreGrupo = nuevoGrupo?.trim();
    if (nombreGrupo) {
      setGrupos((g) => (g.includes(nombreGrupo) ? g : [...g, nombreGrupo]));
      setGrupo(nombreGrupo);
    }
    setNuevoGrupo(null);
  };

  const saldoInicial = parsearMonto(saldo);

  const guardar = async () => {
    if (!nombre.trim()) return Alert.alert('Falta el nombre', 'Ponle un nombre a la cuenta, por ejemplo BBVA o Nequi.');
    setGuardando(true);
    try {
      await crearCuenta(db, { nombre, color, grupo, saldoInicial });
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
            cuenta={{ nombre: nombre.trim() || 'Nombre de la cuenta', color, saldo: saldoInicial }}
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
            <Etiqueta>Grupo</Etiqueta>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {grupos.map((g) => (
                <Chip
                  key={g}
                  texto={g}
                  activo={grupo === g}
                  onPress={() => setGrupo(g)}
                  colorActivo={colores.verde}
                  fondoActivo={colores.verdeSuave}
                />
              ))}
              <Chip texto="+ Nuevo grupo" activo={false} onPress={() => setNuevoGrupo('')} />
            </View>
            {nuevoGrupo !== null ? (
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <TextInput
                  value={nuevoGrupo}
                  onChangeText={setNuevoGrupo}
                  placeholder="Ej: Anala Joyería"
                  placeholderTextColor="#8A8D86"
                  autoFocus
                  onSubmitEditing={agregarGrupo}
                  accessibilityLabel="Nombre del grupo"
                  style={estilos.campoGrupo}
                />
                <Pressable onPress={agregarGrupo} style={estilos.botonGrupo} accessibilityRole="button">
                  <Text style={{ fontFamily: fuentes.negrita, color: colores.blanco }}>Agregar</Text>
                </Pressable>
              </View>
            ) : null}
            <Text style={estilos.ayuda}>Sirve para separar tu plata personal de la del emprendimiento.</Text>
          </View>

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
  ayuda: { fontFamily: fuentes.normal, fontSize: 13, color: colores.suave },
  campoGrupo: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderColor: colores.bordeCampo,
    borderRadius: 12,
    backgroundColor: colores.superficie,
    paddingHorizontal: 12,
    fontFamily: fuentes.normal,
    fontSize: 15,
    color: colores.texto,
  },
  botonGrupo: { height: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colores.verde, justifyContent: 'center' },
  colorActivo: { borderWidth: 3, borderColor: colores.fondo, outlineWidth: 2, outlineColor: colores.texto },
});
