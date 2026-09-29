import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Boton, Campo, Etiqueta, SelectorCuenta } from '../../src/components/Formulario';
import { listarCuentas, type Cuenta } from '../../src/db/cuentas';
import { crearDeuda, obtenerDeuda, pagarDeuda, type Deuda } from '../../src/db/deudas';
import { colores, fuentes, radio } from '../../src/theme';
import { esFechaValida, formatoPlata, parsearMonto } from '../../src/utils/formato';

/**
 * Sin parámetros: crea una deuda nueva.
 * Con ?pagar=<id>: registra un pago a esa deuda.
 */
export default function DeudaNueva() {
  const { pagar } = useLocalSearchParams<{ pagar?: string }>();
  return pagar ? <RegistrarPago deudaId={Number(pagar)} /> : <CrearDeuda />;
}

function Encabezado({ titulo }: { titulo: string }) {
  return (
    <View style={estilos.encabezado}>
      <Text style={estilos.titulo}>{titulo}</Text>
      <Pressable onPress={() => router.back()} accessibilityLabel="Cerrar" style={estilos.cerrar}>
        <Ionicons name="close" size={24} color={colores.texto} />
      </Pressable>
    </View>
  );
}

function CrearDeuda() {
  const db = useSQLiteContext();
  const [nombre, setNombre] = useState('');
  const [monto, setMonto] = useState('');
  const [cuota, setCuota] = useState('');
  const [diaPago, setDiaPago] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [guardando, setGuardando] = useState(false);

  const montoTotal = parsearMonto(monto);
  const valorCuota = parsearMonto(cuota);

  const guardar = async () => {
    const dia = diaPago ? parseInt(diaPago, 10) : null;
    if (!nombre.trim()) return Alert.alert('Falta el nombre', 'Por ejemplo: Cuota moto, Tarjeta de crédito…');
    if (montoTotal <= 0) return Alert.alert('Falta el monto', 'Escribe cuánto debes hoy.');
    if (dia !== null && (isNaN(dia) || dia < 1 || dia > 31)) return Alert.alert('Día inválido', 'El día de pago va del 1 al 31.');
    if (fechaFin && !esFechaValida(fechaFin)) return Alert.alert('Fecha inválida', 'Usa el formato AAAA-MM-DD.');

    setGuardando(true);
    try {
      await crearDeuda(db, {
        nombre,
        montoTotal,
        cuota: valorCuota > 0 ? valorCuota : null,
        diaPago: dia,
        fechaFin: fechaFin || null,
      });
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
          <Encabezado titulo="Nueva deuda" />
          <Campo etiqueta="¿Qué debes?" value={nombre} onChangeText={setNombre} placeholder="Cuota moto, tarjeta de crédito…" autoFocus />
          <Campo
            etiqueta="¿Cuánto debes hoy?"
            value={montoTotal ? formatoPlata(montoTotal) : ''}
            onChangeText={setMonto}
            placeholder="$0"
            keyboardType="number-pad"
          />
          <Campo
            etiqueta="Cuota mensual (opcional)"
            value={valorCuota ? formatoPlata(valorCuota) : ''}
            onChangeText={setCuota}
            placeholder="$0"
            keyboardType="number-pad"
            ayuda="Con la cuota y el día de pago la app calcula cuándo terminas de pagar."
          />
          <Campo
            etiqueta="Día de pago (opcional)"
            value={diaPago}
            onChangeText={(t) => setDiaPago(t.replace(/\D/g, '').slice(0, 2))}
            placeholder="Ej: 5"
            keyboardType="number-pad"
          />
          <Campo
            etiqueta="Fecha final (opcional)"
            value={fechaFin}
            onChangeText={setFechaFin}
            placeholder="AAAA-MM-DD"
            keyboardType="numbers-and-punctuation"
            ayuda="Si la dejas vacía y pusiste cuota, se calcula sola."
          />
          <Boton titulo={guardando ? 'Guardando…' : 'Guardar deuda'} onPress={guardar} deshabilitado={guardando} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function RegistrarPago({ deudaId }: { deudaId: number }) {
  const db = useSQLiteContext();
  const [deuda, setDeuda] = useState<Deuda | null>(null);
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [cuentaId, setCuentaId] = useState<number | null>(null);
  const [monto, setMonto] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    (async () => {
      const [d, c] = await Promise.all([obtenerDeuda(db, deudaId), listarCuentas(db)]);
      setDeuda(d);
      setCuentas(c);
      setCuentaId(c[0]?.id ?? null);
      if (d) setMonto(String(Math.min(d.cuota ?? d.pendiente, d.pendiente)));
    })();
  }, [db, deudaId]);

  const valor = parsearMonto(monto);
  const cuenta = cuentas.find((c) => c.id === cuentaId);

  const guardar = async () => {
    if (!deuda) return;
    if (!cuentaId) return Alert.alert('Falta la cuenta', 'Escoge de qué cuenta sale el pago.');
    if (valor <= 0) return Alert.alert('Falta el monto', 'Escribe cuánto vas a pagar.');
    if (valor > deuda.pendiente) {
      return Alert.alert('Monto muy alto', `En esta deuda solo faltan ${formatoPlata(deuda.pendiente)}.`);
    }
    setGuardando(true);
    try {
      await pagarDeuda(db, { deudaId, cuentaId, monto: valor });
      router.back();
    } catch (e) {
      setGuardando(false);
      Alert.alert('No se pudo registrar el pago', String(e));
    }
  };

  if (!deuda) return <View style={estilos.pantalla} />;

  return (
    <SafeAreaView style={estilos.pantalla}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
          <Encabezado titulo="Registrar pago" />

          <View style={estilos.resumen}>
            <Text style={estilos.nombreDeuda}>{deuda.nombre}</Text>
            <Text style={estilos.suave}>
              Faltan <Text style={{ fontFamily: fuentes.negrita, color: colores.rojo }}>{formatoPlata(deuda.pendiente)}</Text>
            </Text>
          </View>

          <Campo
            etiqueta="¿Cuánto vas a pagar?"
            value={valor ? formatoPlata(valor) : ''}
            onChangeText={setMonto}
            placeholder="$0"
            keyboardType="number-pad"
          />

          <View style={{ gap: 6 }}>
            <Etiqueta>¿De qué cuenta sale?</Etiqueta>
            {cuentas.length === 0 ? (
              <Text style={estilos.suave}>Primero crea una cuenta en la pestaña Cuentas.</Text>
            ) : (
              <SelectorCuenta cuentas={cuentas} seleccionada={cuentaId} onSeleccionar={setCuentaId} />
            )}
          </View>

          {cuenta && valor > 0 ? (
            <Text style={[estilos.suave, { textAlign: 'center' }]}>
              A {cuenta.nombre} le quedarían{' '}
              <Text style={{ fontFamily: fuentes.negrita, color: colores.texto }}>{formatoPlata(cuenta.saldo - valor)}</Text> y
              la deuda baja a{' '}
              <Text style={{ fontFamily: fuentes.negrita, color: colores.texto }}>
                {formatoPlata(Math.max(deuda.pendiente - valor, 0))}
              </Text>
            </Text>
          ) : null}

          <Boton titulo={guardando ? 'Guardando…' : 'Registrar pago'} onPress={guardar} deshabilitado={guardando || cuentas.length === 0} />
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
  resumen: {
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.tarjeta,
    padding: 16,
    gap: 4,
  },
  nombreDeuda: { fontFamily: fuentes.negrita, fontSize: 18, color: colores.texto },
});
