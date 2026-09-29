import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Boton, Campo, Chip, Etiqueta, SelectorCuenta } from '../../src/components/Formulario';
import { listarCuentas, type Cuenta } from '../../src/db/cuentas';
import {
  agregarMovimiento,
  crearCategoria,
  listarCategorias,
  type Categoria,
  type TipoMovimiento,
} from '../../src/db/movimientos';
import { CATEGORIA_PAGO_DEUDA } from '../../src/db/schema';
import { colores, fuentes } from '../../src/theme';
import { ayerISO, esFechaValida, formatoPlata, hoyISO, parsearMonto } from '../../src/utils/formato';

export default function NuevoMovimiento() {
  const params = useLocalSearchParams<{ cuenta?: string; tipo?: TipoMovimiento }>();
  const db = useSQLiteContext();

  const [tipo, setTipo] = useState<TipoMovimiento>(params.tipo === 'ingreso' ? 'ingreso' : 'gasto');
  const [monto, setMonto] = useState('');
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [cuentaId, setCuentaId] = useState<number | null>(params.cuenta ? Number(params.cuenta) : null);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [categoriaId, setCategoriaId] = useState<number | null>(null);
  const [nuevaCategoria, setNuevaCategoria] = useState<string | null>(null);
  const [descripcion, setDescripcion] = useState('');
  const [fecha, setFecha] = useState(hoyISO());
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    listarCuentas(db).then((c) => {
      setCuentas(c);
      setCuentaId((actual) => actual ?? c[0]?.id ?? null);
    });
  }, [db]);

  useEffect(() => {
    listarCategorias(db, tipo).then((c) => {
      // "Pago de deuda" se usa solo desde la pantalla de deudas.
      setCategorias(c.filter((x) => x.nombre !== CATEGORIA_PAGO_DEUDA));
      setCategoriaId(null);
    });
  }, [db, tipo]);

  const valor = parsearMonto(monto);
  const cuenta = cuentas.find((c) => c.id === cuentaId);
  const saldoDespues = cuenta ? cuenta.saldo + (tipo === 'ingreso' ? valor : -valor) : 0;
  const esGasto = tipo === 'gasto';

  const agregarCategoria = async () => {
    const nombre = nuevaCategoria?.trim();
    if (!nombre) {
      setNuevaCategoria(null);
      return;
    }
    const id = await crearCategoria(db, nombre, tipo);
    setCategorias((c) => [...c, { id, nombre, tipo }]);
    setCategoriaId(id);
    setNuevaCategoria(null);
  };

  const guardar = async () => {
    if (!cuentaId) return Alert.alert('Falta la cuenta', 'Escoge de qué cuenta sale o a cuál entra la plata.');
    if (valor <= 0) return Alert.alert('Falta el monto', 'Escribe cuánto fue.');
    if (!esFechaValida(fecha)) return Alert.alert('Fecha inválida', 'Usa el formato AAAA-MM-DD, por ejemplo 2026-09-29.');

    setGuardando(true);
    try {
      await agregarMovimiento(db, { cuentaId, categoriaId, tipo, monto: valor, descripcion, fecha });
      router.back();
    } catch (e) {
      setGuardando(false);
      Alert.alert('No se pudo guardar', String(e));
    }
  };

  if (cuentas.length === 0) {
    return (
      <SafeAreaView style={[estilos.pantalla, { padding: 24, justifyContent: 'center', gap: 16 }]}>
        <Text style={estilos.titulo}>Primero crea una cuenta</Text>
        <Text style={estilos.suave}>Para registrar movimientos necesitas al menos una cuenta (BBVA, Nequi, efectivo…).</Text>
        <Boton titulo="Crear cuenta" onPress={() => router.replace('/cuenta/nueva')} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={estilos.pantalla}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
          <View style={estilos.encabezado}>
            <Text style={estilos.titulo}>Nuevo movimiento</Text>
            <Pressable onPress={() => router.back()} accessibilityLabel="Cerrar" style={estilos.cerrar}>
              <Ionicons name="close" size={24} color={colores.texto} />
            </Pressable>
          </View>

          <View style={estilos.segmento}>
            {(['gasto', 'ingreso'] as const).map((t) => {
              const activo = tipo === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => setTipo(t)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: activo }}
                  style={[
                    estilos.opcionSegmento,
                    activo && { backgroundColor: t === 'gasto' ? colores.rojo : colores.verde },
                  ]}
                >
                  <Text style={[estilos.textoSegmento, activo && { color: colores.blanco, fontFamily: fuentes.negrita }]}>
                    {t === 'gasto' ? 'Gasto' : 'Ingreso'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={{ alignItems: 'center', gap: 4 }}>
            <Text style={estilos.suave}>¿Cuánto?</Text>
            <TextInput
              value={valor ? formatoPlata(valor) : ''}
              onChangeText={setMonto}
              placeholder="$0"
              placeholderTextColor="#B9B2A3"
              keyboardType="number-pad"
              autoFocus
              accessibilityLabel="Monto"
              style={estilos.monto}
            />
          </View>

          <View style={{ gap: 6 }}>
            <Etiqueta>Cuenta</Etiqueta>
            <SelectorCuenta cuentas={cuentas} seleccionada={cuentaId} onSeleccionar={setCuentaId} />
          </View>

          <View style={{ gap: 8 }}>
            <Etiqueta>Categoría</Etiqueta>
            <View style={estilos.grilla}>
              {categorias.map((c) => (
                <View key={c.id} style={estilos.celda}>
                  <Chip
                    texto={c.nombre}
                    activo={categoriaId === c.id}
                    onPress={() => setCategoriaId(categoriaId === c.id ? null : c.id)}
                    colorActivo={esGasto ? colores.rojo : colores.verde}
                    fondoActivo={esGasto ? colores.rojoSuave : colores.verdeSuave}
                  />
                </View>
              ))}
              <View style={estilos.celda}>
                <Chip texto="+ Nueva" activo={false} onPress={() => setNuevaCategoria('')} />
              </View>
            </View>
            {nuevaCategoria !== null ? (
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <TextInput
                  value={nuevaCategoria}
                  onChangeText={setNuevaCategoria}
                  placeholder="Nombre de la categoría"
                  placeholderTextColor="#8A8D86"
                  autoFocus
                  onSubmitEditing={agregarCategoria}
                  style={[estilos.campoCategoria, { flex: 1 }]}
                />
                <Pressable onPress={agregarCategoria} style={estilos.botonCategoria} accessibilityRole="button">
                  <Text style={{ fontFamily: fuentes.negrita, color: colores.blanco }}>Agregar</Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          <Campo
            etiqueta="Descripción"
            value={descripcion}
            onChangeText={setDescripcion}
            placeholder={esGasto ? 'Ej: Almuerzo, tanqueada…' : 'Ej: Pago quincena'}
          />

          <View style={{ gap: 8 }}>
            <Etiqueta>Fecha</Etiqueta>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Chip texto="Hoy" activo={fecha === hoyISO()} onPress={() => setFecha(hoyISO())} colorActivo={colores.verde} fondoActivo={colores.verdeSuave} />
              <Chip texto="Ayer" activo={fecha === ayerISO()} onPress={() => setFecha(ayerISO())} colorActivo={colores.verde} fondoActivo={colores.verdeSuave} />
              <TextInput
                value={fecha}
                onChangeText={setFecha}
                placeholder="AAAA-MM-DD"
                placeholderTextColor="#8A8D86"
                keyboardType="numbers-and-punctuation"
                accessibilityLabel="Otra fecha"
                style={[estilos.campoCategoria, { flex: 1 }]}
              />
            </View>
          </View>

          {cuenta && valor > 0 ? (
            <Text style={[estilos.suave, { textAlign: 'center' }]}>
              A {cuenta.nombre} le quedarían{' '}
              <Text style={{ fontFamily: fuentes.negrita, color: saldoDespues < 0 ? colores.rojo : colores.texto }}>
                {formatoPlata(saldoDespues)}
              </Text>
            </Text>
          ) : null}

          <Boton
            titulo={guardando ? 'Guardando…' : esGasto ? 'Guardar gasto' : 'Guardar ingreso'}
            onPress={guardar}
            deshabilitado={guardando}
          />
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
  suave: { fontFamily: fuentes.normal, fontSize: 14, color: colores.suave },
  segmento: { flexDirection: 'row', backgroundColor: '#E7E2D6', borderRadius: 14, padding: 4, gap: 4 },
  opcionSegmento: { flex: 1, height: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  textoSegmento: { fontFamily: fuentes.semi, fontSize: 15, color: '#3F433E' },
  monto: { width: '100%', textAlign: 'center', fontFamily: fuentes.titulo, fontSize: 44, color: colores.texto, paddingVertical: 4 },
  grilla: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  celda: { width: '33.333%', padding: 4 },
  campoCategoria: {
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
  botonCategoria: { height: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colores.verde, justifyContent: 'center' },
});
