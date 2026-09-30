import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { listarCuentas, type Cuenta } from '../db/cuentas';
import { listarCategorias, type Categoria } from '../db/movimientos';
import { crearPagoFijo, obtenerPagoFijo, registrarPagoFijo, type FrecuenciaFija, type PagoFijo } from '../db/pagosFijos';
import { CATEGORIA_PAGO_DEUDA } from '../db/schema';
import {
  agregarCompra,
  crearDeuda,
  crearTarjeta,
  obtenerDeuda,
  obtenerTarjeta,
  pagarDeuda,
  pagarTarjeta,
  type Deuda,
  type Tarjeta,
} from '../db/deudas';
import { colores, fuentes, radio } from '../theme';
import { diasDePago, esFechaValida, formatoFecha, formatoPlata, parsearMonto, type Frecuencia } from '../utils/formato';
import { Boton, Campo, Chip, Etiqueta, SelectorCuenta } from './Formulario';

function Pantalla({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <SafeAreaView style={estilos.pantalla}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
          <View style={estilos.encabezado}>
            <Text style={estilos.titulo}>{titulo}</Text>
            <Pressable onPress={() => router.back()} accessibilityLabel="Cerrar" style={estilos.cerrar}>
              <Ionicons name="close" size={24} color={colores.texto} />
            </Pressable>
          </View>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function leerDia(texto: string): number | null | 'invalido' {
  if (!texto) return null;
  const dia = parseInt(texto, 10);
  return isNaN(dia) || dia < 1 || dia > 31 ? 'invalido' : dia;
}

// ─── Crear deuda o tarjeta ────────────────────────────────────────────────

export function CrearDeudaOTarjeta() {
  const [tipo, setTipo] = useState<'deuda' | 'tarjeta'>('deuda');
  return (
    <Pantalla titulo={tipo === 'deuda' ? 'Nueva deuda' : 'Nueva tarjeta'}>
      <View style={estilos.segmento}>
        {(
          [
            ['deuda', 'Deuda'],
            ['tarjeta', 'Tarjeta de crédito'],
          ] as const
        ).map(([clave, texto]) => {
          const activo = tipo === clave;
          return (
            <Pressable
              key={clave}
              onPress={() => setTipo(clave)}
              accessibilityRole="tab"
              accessibilityState={{ selected: activo }}
              style={[estilos.opcionSegmento, activo && { backgroundColor: colores.texto }]}
            >
              <Text style={[estilos.textoSegmento, activo && { color: colores.blanco, fontFamily: fuentes.negrita }]}>
                {texto}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {tipo === 'deuda' ? <FormularioDeuda /> : <FormularioTarjeta />}
    </Pantalla>
  );
}

function FormularioDeuda() {
  const db = useSQLiteContext();
  const [nombre, setNombre] = useState('');
  const [monto, setMonto] = useState('');
  const [cuota, setCuota] = useState('');
  const [frecuencia, setFrecuencia] = useState<Frecuencia>('mensual');
  const [diaPago, setDiaPago] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [guardando, setGuardando] = useState(false);

  const montoTotal = parsearMonto(monto);
  const valorCuota = parsearMonto(cuota);
  const dia = leerDia(diaPago);

  const ayudaDia =
    typeof dia === 'number' && frecuencia === 'quincenal'
      ? `Pagas los días ${diasDePago(dia, 'quincenal').join(' y ')} de cada mes.`
      : frecuencia === 'quincenal'
        ? 'Escribe el primer día; el segundo pago es 15 días después.'
        : undefined;

  const guardar = async () => {
    if (!nombre.trim()) return Alert.alert('Falta el nombre', 'Por ejemplo: Cuota moto, Celular…');
    if (montoTotal <= 0) return Alert.alert('Falta el monto', 'Escribe cuánto debes hoy.');
    if (dia === 'invalido') return Alert.alert('Día inválido', 'El día de pago va del 1 al 31.');
    if (fechaFin && !esFechaValida(fechaFin)) return Alert.alert('Fecha inválida', 'Usa el formato AAAA-MM-DD.');

    setGuardando(true);
    try {
      await crearDeuda(db, {
        nombre,
        montoTotal,
        cuota: valorCuota > 0 ? valorCuota : null,
        diaPago: dia,
        frecuencia,
        fechaFin: fechaFin || null,
      });
      router.back();
    } catch (e) {
      setGuardando(false);
      Alert.alert('No se pudo guardar', String(e));
    }
  };

  return (
    <>
      <Campo etiqueta="¿Qué debes?" value={nombre} onChangeText={setNombre} placeholder="Cuota moto, celular…" autoFocus />
      <Campo
        etiqueta="¿Cuánto debes hoy?"
        value={montoTotal ? formatoPlata(montoTotal) : ''}
        onChangeText={setMonto}
        placeholder="$0"
        keyboardType="number-pad"
      />
      <Campo
        etiqueta="Valor de la cuota (opcional)"
        value={valorCuota ? formatoPlata(valorCuota) : ''}
        onChangeText={setCuota}
        placeholder="$0"
        keyboardType="number-pad"
        ayuda="Con la cuota y el día de pago la app calcula cuándo terminas de pagar."
      />
      <View style={{ gap: 8 }}>
        <Etiqueta>¿Cada cuánto pagas?</Etiqueta>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip
            texto="Cada mes"
            activo={frecuencia === 'mensual'}
            onPress={() => setFrecuencia('mensual')}
            colorActivo={colores.verde}
            fondoActivo={colores.verdeSuave}
          />
          <Chip
            texto="Cada quincena"
            activo={frecuencia === 'quincenal'}
            onPress={() => setFrecuencia('quincenal')}
            colorActivo={colores.verde}
            fondoActivo={colores.verdeSuave}
          />
        </View>
      </View>
      <Campo
        etiqueta={frecuencia === 'quincenal' ? 'Primer día de pago (opcional)' : 'Día de pago (opcional)'}
        value={diaPago}
        onChangeText={(t) => setDiaPago(t.replace(/\D/g, '').slice(0, 2))}
        placeholder="Ej: 5"
        keyboardType="number-pad"
        ayuda={ayudaDia}
      />
      <Campo
        etiqueta="Fecha final (opcional)"
        value={fechaFin}
        onChangeText={setFechaFin}
        placeholder="AAAA-MM-DD"
        keyboardType="numbers-and-punctuation"
        ayuda="Si la dejas vacía y pusiste cuota y día, se calcula sola."
      />
      <Boton titulo={guardando ? 'Guardando…' : 'Guardar deuda'} onPress={guardar} deshabilitado={guardando} />
    </>
  );
}

function FormularioTarjeta() {
  const db = useSQLiteContext();
  const [nombre, setNombre] = useState('');
  const [diaPago, setDiaPago] = useState('');
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    const dia = leerDia(diaPago);
    if (!nombre.trim()) return Alert.alert('Falta el nombre', 'Por ejemplo: Tarjeta de crédito BBVA.');
    if (dia === null || dia === 'invalido') return Alert.alert('Falta el día de pago', 'Escribe el día del mes en que pagas la tarjeta (1 a 31).');

    setGuardando(true);
    try {
      const id = await crearTarjeta(db, { nombre, diaPago: dia });
      router.replace(`/tarjeta/${id}`);
    } catch (e) {
      setGuardando(false);
      Alert.alert('No se pudo guardar', String(e));
    }
  };

  return (
    <>
      <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} placeholder="Tarjeta de crédito BBVA" autoFocus />
      <Campo
        etiqueta="Día de pago"
        value={diaPago}
        onChangeText={(t) => setDiaPago(t.replace(/\D/g, '').slice(0, 2))}
        placeholder="Ej: 15"
        keyboardType="number-pad"
        ayuda="Después, dentro de la tarjeta, agregas las compras a cuotas (lavadora, tenis…)."
      />
      <Boton titulo={guardando ? 'Guardando…' : 'Crear tarjeta'} onPress={guardar} deshabilitado={guardando} />
    </>
  );
}

// ─── Nueva compra a cuotas ───────────────────────────────────────────────

export function NuevaCompra({ tarjetaId }: { tarjetaId: number }) {
  const db = useSQLiteContext();
  const [tarjeta, setTarjeta] = useState<Tarjeta | null>(null);
  const [nombre, setNombre] = useState('');
  const [valor, setValor] = useState('');
  const [cuotas, setCuotas] = useState('');
  const [pagadas, setPagadas] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    obtenerTarjeta(db, tarjetaId).then(setTarjeta);
  }, [db, tarjetaId]);

  const valorCompra = parsearMonto(valor);
  const numCuotas = parseInt(cuotas, 10) || 0;
  const numPagadas = parseInt(pagadas, 10) || 0;
  const valorCuota = numCuotas > 0 ? Math.ceil(valorCompra / numCuotas) : 0;

  const guardar = async () => {
    if (!nombre.trim()) return Alert.alert('Falta el nombre', 'Por ejemplo: Lavadora.');
    if (valorCompra <= 0) return Alert.alert('Falta el valor', 'Escribe cuánto costó la compra.');
    if (numCuotas < 1) return Alert.alert('Faltan las cuotas', 'Escribe en cuántas cuotas la diferiste.');
    if (numPagadas >= numCuotas) return Alert.alert('Revisa las cuotas', 'Las cuotas ya pagadas deben ser menos que el total.');

    setGuardando(true);
    try {
      await agregarCompra(db, { tarjetaId, nombre, valor: valorCompra, cuotas: numCuotas, cuotasPagadas: numPagadas });
      router.back();
    } catch (e) {
      setGuardando(false);
      Alert.alert('No se pudo guardar', String(e));
    }
  };

  return (
    <Pantalla titulo="Nueva compra">
      {tarjeta ? <Text style={estilos.suave}>En {tarjeta.nombre}</Text> : null}
      <Campo etiqueta="¿Qué compraste?" value={nombre} onChangeText={setNombre} placeholder="Lavadora, tenis…" autoFocus />
      <Campo
        etiqueta="Valor de la compra"
        value={valorCompra ? formatoPlata(valorCompra) : ''}
        onChangeText={setValor}
        placeholder="$0"
        keyboardType="number-pad"
      />
      <Campo
        etiqueta="¿A cuántas cuotas?"
        value={cuotas}
        onChangeText={(t) => setCuotas(t.replace(/\D/g, '').slice(0, 2))}
        placeholder="Ej: 10"
        keyboardType="number-pad"
      />
      <Campo
        etiqueta="Cuotas que ya pagaste (opcional)"
        value={pagadas}
        onChangeText={(t) => setPagadas(t.replace(/\D/g, '').slice(0, 2))}
        placeholder="0"
        keyboardType="number-pad"
        ayuda="Si la compra es de antes, pon cuántas cuotas llevas. No se descuentan de tus cuentas."
      />
      {valorCuota > 0 ? (
        <Text style={[estilos.suave, { textAlign: 'center' }]}>
          Quedaría en <Text style={estilos.fuerte}>{numCuotas} cuotas de {formatoPlata(valorCuota)}</Text> al mes
        </Text>
      ) : null}
      <Boton titulo={guardando ? 'Guardando…' : 'Agregar compra'} onPress={guardar} deshabilitado={guardando} />
    </Pantalla>
  );
}

// ─── Pagos fijos ─────────────────────────────────────────────────────────

const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export function NuevoPagoFijo() {
  const db = useSQLiteContext();
  const [nombre, setNombre] = useState('');
  const [valor, setValor] = useState('');
  const [frecuencia, setFrecuencia] = useState<FrecuenciaFija>('mensual');
  const [diaPago, setDiaPago] = useState('');
  const [mesPago, setMesPago] = useState<number | null>(null);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [categoriaId, setCategoriaId] = useState<number | null>(null);
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [cuentaId, setCuentaId] = useState<number | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    listarCategorias(db, 'gasto').then((c) => setCategorias(c.filter((x) => x.nombre !== CATEGORIA_PAGO_DEUDA)));
    listarCuentas(db).then((c) => {
      setCuentas(c);
      setCuentaId(c[0]?.id ?? null);
    });
  }, [db]);

  const monto = parsearMonto(valor);
  const dia = leerDia(diaPago);

  const guardar = async () => {
    if (!nombre.trim()) return Alert.alert('Falta el nombre', 'Por ejemplo: Arriendo, Plan celular…');
    if (monto <= 0) return Alert.alert('Falta el valor', 'Escribe cuánto pagas cada vez.');
    if (dia === null || dia === 'invalido') return Alert.alert('Falta el día de pago', 'Escribe el día del mes (1 a 31).');
    if (frecuencia === 'anual' && !mesPago) return Alert.alert('Falta el mes', 'Escoge en qué mes se cobra.');

    setGuardando(true);
    try {
      await crearPagoFijo(db, { nombre, monto, frecuencia, diaPago: dia, mesPago, categoriaId, cuentaId });
      router.back();
    } catch (e) {
      setGuardando(false);
      Alert.alert('No se pudo guardar', String(e));
    }
  };

  const chipVerde = { colorActivo: colores.verde, fondoActivo: colores.verdeSuave };

  return (
    <Pantalla titulo="Nuevo pago fijo">
      <Campo etiqueta="¿Qué pagas?" value={nombre} onChangeText={setNombre} placeholder="Arriendo, plan celular, Google One…" autoFocus />
      <Campo
        etiqueta="Valor"
        value={monto ? formatoPlata(monto) : ''}
        onChangeText={setValor}
        placeholder="$0"
        keyboardType="number-pad"
      />
      <View style={{ gap: 8 }}>
        <Etiqueta>¿Cada cuánto?</Etiqueta>
        <View style={estilos.grilla}>
          {(
            [
              ['mensual', 'Cada mes'],
              ['quincenal', 'Quincenal'],
              ['anual', 'Cada año'],
            ] as const
          ).map(([clave, texto]) => (
            <View key={clave} style={estilos.celda3}>
              <Chip texto={texto} activo={frecuencia === clave} onPress={() => setFrecuencia(clave)} {...chipVerde} />
            </View>
          ))}
        </View>
      </View>
      <Campo
        etiqueta={frecuencia === 'quincenal' ? 'Primer día de pago' : 'Día de pago'}
        value={diaPago}
        onChangeText={(t) => setDiaPago(t.replace(/\D/g, '').slice(0, 2))}
        placeholder="Ej: 1"
        keyboardType="number-pad"
        ayuda={
          frecuencia === 'quincenal' && typeof dia === 'number'
            ? `Pagas los días ${diasDePago(dia, 'quincenal').join(' y ')} de cada mes.`
            : undefined
        }
      />
      {frecuencia === 'anual' ? (
        <View style={{ gap: 8 }}>
          <Etiqueta>¿En qué mes?</Etiqueta>
          <View style={estilos.grilla}>
            {MESES_CORTOS.map((m, i) => (
              <View key={m} style={estilos.celda4}>
                <Chip texto={m} activo={mesPago === i + 1} onPress={() => setMesPago(i + 1)} {...chipVerde} />
              </View>
            ))}
          </View>
        </View>
      ) : null}
      <View style={{ gap: 8 }}>
        <Etiqueta>Categoría</Etiqueta>
        <View style={estilos.grilla}>
          {categorias.map((c) => (
            <View key={c.id} style={estilos.celda3}>
              <Chip texto={c.nombre} activo={categoriaId === c.id} onPress={() => setCategoriaId(categoriaId === c.id ? null : c.id)} />
            </View>
          ))}
        </View>
      </View>
      <View style={{ gap: 6 }}>
        <Etiqueta>¿De qué cuenta sale normalmente?</Etiqueta>
        {cuentas.length === 0 ? (
          <Text style={estilos.suave}>Aún no tienes cuentas; la escoges al pagar.</Text>
        ) : (
          <SelectorCuenta cuentas={cuentas} seleccionada={cuentaId} onSeleccionar={setCuentaId} />
        )}
        <Text style={[estilos.suave, { fontSize: 13 }]}>Al darle Pagar la puedes cambiar.</Text>
      </View>
      <Boton titulo={guardando ? 'Guardando…' : 'Guardar pago fijo'} onPress={guardar} deshabilitado={guardando} />
    </Pantalla>
  );
}

export function PagarPagoFijo({ pagoFijoId }: { pagoFijoId: number }) {
  const db = useSQLiteContext();
  const [pago, setPago] = useState<PagoFijo | null>(null);
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [cuentaId, setCuentaId] = useState<number | null>(null);
  const [monto, setMonto] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    (async () => {
      const [p, c] = await Promise.all([obtenerPagoFijo(db, pagoFijoId), listarCuentas(db)]);
      setPago(p);
      setCuentas(c);
      setCuentaId(p?.cuenta_id && c.some((x) => x.id === p.cuenta_id) ? p.cuenta_id : (c[0]?.id ?? null));
      if (p) setMonto(String(p.monto));
    })();
  }, [db, pagoFijoId]);

  const valor = parsearMonto(monto);
  const cuenta = cuentas.find((c) => c.id === cuentaId);

  const guardar = async () => {
    if (!pago?.pendiente) return;
    if (!cuentaId) return Alert.alert('Falta la cuenta', 'Escoge de qué cuenta sale el pago.');
    if (valor <= 0) return Alert.alert('Falta el monto', 'Escribe cuánto pagaste.');
    setGuardando(true);
    try {
      await registrarPagoFijo(db, { pagoFijoId, cuentaId, monto: valor, periodo: pago.pendiente });
      router.back();
    } catch (e) {
      setGuardando(false);
      Alert.alert('No se pudo registrar el pago', String(e));
    }
  };

  return (
    <Pantalla titulo="Pagar">
      {pago ? (
        <>
          <View style={estilos.resumen}>
            <Text style={estilos.nombreDeuda}>{pago.nombre}</Text>
            <Text style={estilos.suave}>
              {pago.pendiente ? `${pago.atrasado ? 'Venció' : 'Vence'} el ${formatoFecha(pago.pendiente)}` : ''}
              {pago.categoria ? ` · ${pago.categoria}` : ''}
            </Text>
          </View>
          <Campo
            etiqueta="¿Cuánto pagaste?"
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
              A {cuenta.nombre} le quedarían <Text style={estilos.fuerte}>{formatoPlata(cuenta.saldo - valor)}</Text>
            </Text>
          ) : null}
          <Boton
            titulo={guardando ? 'Guardando…' : 'Registrar pago'}
            onPress={guardar}
            deshabilitado={guardando || cuentas.length === 0}
          />
        </>
      ) : null}
    </Pantalla>
  );
}

// ─── Pagos ───────────────────────────────────────────────────────────────

function FormularioPago({
  nombre,
  pendiente,
  montoSugerido,
  textoBoton,
  alPagar,
}: {
  nombre: string;
  pendiente: number;
  montoSugerido: number;
  textoBoton: string;
  alPagar: (cuentaId: number, monto: number) => Promise<void>;
}) {
  const db = useSQLiteContext();
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [cuentaId, setCuentaId] = useState<number | null>(null);
  const [monto, setMonto] = useState(String(montoSugerido));
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    listarCuentas(db).then((c) => {
      setCuentas(c);
      setCuentaId(c[0]?.id ?? null);
    });
  }, [db]);

  const valor = parsearMonto(monto);
  const cuenta = cuentas.find((c) => c.id === cuentaId);

  const guardar = async () => {
    if (!cuentaId) return Alert.alert('Falta la cuenta', 'Escoge de qué cuenta sale el pago.');
    if (valor <= 0) return Alert.alert('Falta el monto', 'Escribe cuánto vas a pagar.');
    if (valor > pendiente) return Alert.alert('Monto muy alto', `Solo faltan ${formatoPlata(pendiente)}.`);
    setGuardando(true);
    try {
      await alPagar(cuentaId, valor);
      router.back();
    } catch (e) {
      setGuardando(false);
      Alert.alert('No se pudo registrar el pago', String(e));
    }
  };

  return (
    <>
      <View style={estilos.resumen}>
        <Text style={estilos.nombreDeuda}>{nombre}</Text>
        <Text style={estilos.suave}>
          Faltan <Text style={{ fontFamily: fuentes.negrita, color: colores.rojo }}>{formatoPlata(pendiente)}</Text>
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
          A {cuenta.nombre} le quedarían <Text style={estilos.fuerte}>{formatoPlata(cuenta.saldo - valor)}</Text> y la deuda
          baja a <Text style={estilos.fuerte}>{formatoPlata(Math.max(pendiente - valor, 0))}</Text>
        </Text>
      ) : null}

      <Boton
        titulo={guardando ? 'Guardando…' : textoBoton}
        onPress={guardar}
        deshabilitado={guardando || cuentas.length === 0}
      />
    </>
  );
}

export function RegistrarPago({ deudaId }: { deudaId: number }) {
  const db = useSQLiteContext();
  const [deuda, setDeuda] = useState<Deuda | null>(null);

  useEffect(() => {
    obtenerDeuda(db, deudaId).then(setDeuda);
  }, [db, deudaId]);

  return (
    <Pantalla titulo="Registrar pago">
      {deuda ? (
        <FormularioPago
          nombre={deuda.nombre}
          pendiente={deuda.pendiente}
          montoSugerido={Math.min(deuda.cuota ?? deuda.pendiente, deuda.pendiente)}
          textoBoton="Registrar pago"
          alPagar={(cuentaId, monto) => pagarDeuda(db, { deudaId, cuentaId, monto })}
        />
      ) : null}
    </Pantalla>
  );
}

export function PagarTarjeta({ tarjetaId }: { tarjetaId: number }) {
  const db = useSQLiteContext();
  const [tarjeta, setTarjeta] = useState<Tarjeta | null>(null);

  useEffect(() => {
    obtenerTarjeta(db, tarjetaId).then(setTarjeta);
  }, [db, tarjetaId]);

  return (
    <Pantalla titulo="Pagar tarjeta">
      {tarjeta ? (
        <>
          <FormularioPago
            nombre={tarjeta.nombre}
            pendiente={tarjeta.pendiente}
            montoSugerido={tarjeta.pagoMes}
            textoBoton="Pagar tarjeta"
            alPagar={(cuentaId, monto) => pagarTarjeta(db, { tarjetaId, cuentaId, monto })}
          />
          <Text style={[estilos.suave, { textAlign: 'center', fontSize: 13 }]}>
            El pago cubre primero la cuota de cada compra; si pagas más, se abona a la que termina primero.
          </Text>
        </>
      ) : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenido: { padding: 20, gap: 18, paddingBottom: 40 },
  encabezado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titulo: { fontFamily: fuentes.titulo, fontSize: 24, color: colores.texto },
  cerrar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  suave: { fontFamily: fuentes.normal, fontSize: 14, color: colores.suave },
  fuerte: { fontFamily: fuentes.negrita, color: colores.texto },
  segmento: { flexDirection: 'row', backgroundColor: '#E7E2D6', borderRadius: 14, padding: 4, gap: 4 },
  opcionSegmento: { flex: 1, height: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  textoSegmento: { fontFamily: fuentes.semi, fontSize: 15, color: '#3F433E' },
  resumen: {
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.tarjeta,
    padding: 16,
    gap: 4,
  },
  nombreDeuda: { fontFamily: fuentes.negrita, fontSize: 18, color: colores.texto },
  grilla: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  celda3: { width: '33.333%', padding: 4 },
  celda4: { width: '25%', padding: 4 },
});
