import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { filtrarMovimientos, FiltroCuentas, filtroValido, ResumenPorCuenta, type Filtro } from '../../src/components/FiltroCuentas';
import { iconoDeCategoria } from '../../src/components/iconos';
import { listarCuentas, type Cuenta } from '../../src/db/cuentas';
import { eliminarMovimiento, listarMovimientosEnRango, type MovimientoConCuenta } from '../../src/db/movimientos';
import { colores, fuentes, radio } from '../../src/theme';
import {
  aISO,
  diaDeLaSemana,
  formatoPlata,
  hoyISO,
  nombreMes,
  ultimoDiaDelMes,
} from '../../src/utils/formato';

type Periodo = 'q1' | 'q2' | 'mes';

function rango(anio: number, mes: number, periodo: Periodo): { desde: string; hasta: string } {
  const ultimo = ultimoDiaDelMes(anio, mes);
  const inicio = periodo === 'q2' ? 16 : 1;
  const fin = periodo === 'q1' ? 15 : ultimo;
  return { desde: aISO(new Date(anio, mes, inicio)), hasta: aISO(new Date(anio, mes, fin)) };
}

export default function Gastos() {
  const db = useSQLiteContext();
  const hoy = new Date();
  const [anio, setAnio] = useState(hoy.getFullYear());
  const [mes, setMes] = useState(hoy.getMonth());
  const [periodo, setPeriodo] = useState<Periodo>(hoy.getDate() <= 15 ? 'q1' : 'q2');
  const [movimientos, setMovimientos] = useState<MovimientoConCuenta[]>([]);
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [filtroElegido, setFiltro] = useState<Filtro>('todo');
  const filtro = filtroValido(cuentas, filtroElegido);

  const { desde, hasta } = rango(anio, mes, periodo);
  const ultimo = ultimoDiaDelMes(anio, mes);

  const cargar = useCallback(async () => {
    const [m, c] = await Promise.all([listarMovimientosEnRango(db, desde, hasta), listarCuentas(db)]);
    setMovimientos(m);
    setCuentas(c);
  }, [db, desde, hasta]);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar]),
  );

  const cambiarMes = (delta: number) => {
    const d = new Date(anio, mes + delta, 1);
    setAnio(d.getFullYear());
    setMes(d.getMonth());
  };

  // Solo los movimientos de la cuenta o grupo escogido, para que no se mezclen.
  const visibles = useMemo(() => filtrarMovimientos(movimientos, cuentas, filtro), [movimientos, cuentas, filtro]);

  const { gastos, ingresos, porCategoria, dias } = useMemo(() => {
    const soloGastos = visibles.filter((m) => m.tipo === 'gasto');
    const categorias = new Map<string, number>();
    const porDia = new Map<string, MovimientoConCuenta[]>();
    for (const m of soloGastos) {
      const nombre = m.categoria ?? 'Sin categoría';
      categorias.set(nombre, (categorias.get(nombre) ?? 0) + m.monto);
      const lista = porDia.get(m.fecha) ?? [];
      lista.push(m);
      porDia.set(m.fecha, lista);
    }
    return {
      gastos: soloGastos.reduce((s, m) => s + m.monto, 0),
      ingresos: visibles.filter((m) => m.tipo === 'ingreso').reduce((s, m) => s + m.monto, 0),
      porCategoria: [...categorias.entries()].sort((a, b) => b[1] - a[1]),
      dias: [...porDia.entries()].map(([fecha, lista]) => ({
        fecha,
        lista,
        total: lista.reduce((s, m) => s + m.monto, 0),
      })),
    };
  }, [visibles]);

  const borrar = (m: MovimientoConCuenta) => {
    Alert.alert('¿Borrar este gasto?', `${m.descripcion || m.categoria || 'Gasto'} · ${formatoPlata(m.monto)}\nEl saldo de ${m.cuenta} se ajusta solo.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await eliminarMovimiento(db, m.id);
          cargar();
        },
      },
    ]);
  };

  const opciones: { clave: Periodo; titulo: string; dias: string }[] = [
    { clave: 'q1', titulo: '1ª quincena', dias: '1 – 15' },
    { clave: 'q2', titulo: '2ª quincena', dias: `16 – ${ultimo}` },
    { clave: 'mes', titulo: 'Mes', dias: `1 – ${ultimo}` },
  ];
  const diaInicio = periodo === 'q2' ? 16 : 1;
  const diaFin = periodo === 'q1' ? 15 : ultimo;
  const quedo = ingresos - gastos;

  return (
    <SafeAreaView edges={['top']} style={estilos.pantalla}>
      <ScrollView contentContainerStyle={estilos.contenido}>
        <Text style={estilos.titulo}>Gastos</Text>

        <View style={estilos.navMes}>
          <Pressable onPress={() => cambiarMes(-1)} accessibilityLabel="Mes anterior" style={estilos.botonIcono}>
            <Ionicons name="chevron-back" size={22} color={colores.texto} />
          </Pressable>
          <Text style={estilos.nombreMes}>{nombreMes(anio, mes)}</Text>
          <Pressable onPress={() => cambiarMes(1)} accessibilityLabel="Mes siguiente" style={estilos.botonIcono}>
            <Ionicons name="chevron-forward" size={22} color={colores.texto} />
          </Pressable>
        </View>

        <View style={estilos.segmento}>
          {opciones.map((o) => {
            const activo = o.clave === periodo;
            return (
              <Pressable
                key={o.clave}
                onPress={() => setPeriodo(o.clave)}
                accessibilityRole="tab"
                accessibilityState={{ selected: activo }}
                style={[estilos.opcion, activo && { backgroundColor: colores.texto }]}
              >
                <Text style={[estilos.textoOpcion, activo && { color: colores.blanco, fontFamily: fuentes.negrita }]}>
                  {o.titulo}
                </Text>
                <Text style={[estilos.diasOpcion, activo && { color: colores.blanco }]}>{o.dias}</Text>
              </Pressable>
            );
          })}
        </View>

        <FiltroCuentas cuentas={cuentas} valor={filtro} onCambiar={setFiltro} />

        <View style={[estilos.tarjeta, { padding: 16, gap: 12 }]}>
          <View style={{ gap: 2 }}>
            <Text style={estilos.suave}>
              Gastaste del {diaInicio} al {diaFin} de {nombreMes(anio, mes).split(' ')[0].toLowerCase()}
              {filtro === 'todo' && cuentas.length > 1 ? ' (todas las cuentas)' : ''}
            </Text>
            <Text style={estilos.total}>{formatoPlata(gastos)}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={estilos.dato}>
              <Text style={[estilos.suave, { fontSize: 12 }]}>Entró</Text>
              <Text style={[estilos.valorDato, { color: colores.verde }]}>+{formatoPlata(ingresos)}</Text>
            </View>
            {filtro !== 'todo' || cuentas.length < 2 ? (
              <View style={estilos.dato}>
                <Text style={[estilos.suave, { fontSize: 12 }]}>Te quedó</Text>
                <Text style={[estilos.valorDato, quedo < 0 && { color: colores.rojo }]}>{formatoPlata(quedo)}</Text>
              </View>
            ) : null}
          </View>
          {porCategoria.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {porCategoria.map(([nombre, total]) => (
                <Text key={nombre} style={estilos.chip}>
                  {nombre} {formatoPlata(total)}
                </Text>
              ))}
            </View>
          ) : null}
        </View>

        {filtro === 'todo' && cuentas.length > 1 ? <ResumenPorCuenta movs={movimientos} cuentas={cuentas} /> : null}

        {dias.length === 0 ? (
          <Text style={[estilos.suave, { textAlign: 'center', marginTop: 12 }]}>No hay gastos en estas fechas.</Text>
        ) : (
          dias.map((d) => (
            <View key={d.fecha} style={{ gap: 10 }}>
              <View style={estilos.cabeceraDia}>
                <Text style={estilos.nombreDia}>
                  {(d.fecha === hoyISO() ? `Hoy · ${diaDeLaSemana(d.fecha)}` : diaDeLaSemana(d.fecha)).toUpperCase()}
                </Text>
                <Text style={estilos.totalDia}>−{formatoPlata(d.total)}</Text>
              </View>
              <View style={[estilos.tarjeta, { overflow: 'hidden' }]}>
                {d.lista.map((m, i) => (
                  <Pressable
                    key={m.id}
                    onLongPress={() => borrar(m)}
                    accessibilityHint="Mantén presionado para borrar"
                    style={[estilos.fila, i < d.lista.length - 1 && estilos.separador]}
                  >
                    <View style={estilos.icono}>
                      <MaterialCommunityIcons name={iconoDeCategoria(m.categoria, 'gasto')} size={20} color={colores.rojo} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={estilos.tituloFila} numberOfLines={1}>
                        {m.descripcion || m.categoria || 'Gasto'}
                      </Text>
                      <Text style={estilos.suave} numberOfLines={1}>
                        {m.categoria ?? 'Sin categoría'} · {m.cuenta}
                      </Text>
                    </View>
                    <Text style={estilos.montoFila}>−{formatoPlata(m.monto)}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenido: { padding: 20, paddingTop: 16, gap: 14 },
  titulo: { fontFamily: fuentes.titulo, fontSize: 28, color: colores.texto },
  navMes: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  botonIcono: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  nombreMes: { fontFamily: fuentes.negrita, fontSize: 16, color: colores.texto },
  segmento: { flexDirection: 'row', backgroundColor: '#E7E2D6', borderRadius: 14, padding: 4, gap: 4 },
  opcion: { flex: 1, height: 48, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  textoOpcion: { fontFamily: fuentes.semi, fontSize: 14, color: '#3F433E' },
  diasOpcion: { fontFamily: fuentes.normal, fontSize: 11, color: '#3F433E' },
  tarjeta: {
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.tarjeta,
  },
  suave: { fontFamily: fuentes.normal, fontSize: 13, color: colores.suave },
  total: { fontFamily: fuentes.titulo, fontSize: 34, color: colores.rojo },
  dato: { flex: 1, backgroundColor: colores.fondo, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  valorDato: { fontFamily: fuentes.negrita, fontSize: 15, color: colores.texto },
  chip: {
    fontFamily: fuentes.semi,
    fontSize: 12,
    color: '#8A3416',
    backgroundColor: colores.rojoSuave,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  cabeceraDia: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 2 },
  nombreDia: { fontFamily: fuentes.negrita, fontSize: 13, color: colores.suave, letterSpacing: 0.6 },
  totalDia: { fontFamily: fuentes.negrita, fontSize: 13, color: colores.rojo },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  separador: { borderBottomWidth: 1, borderBottomColor: colores.pista },
  icono: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colores.rojoSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tituloFila: { fontFamily: fuentes.semi, fontSize: 15, color: colores.texto },
  montoFila: { fontFamily: fuentes.negrita, fontSize: 15, color: colores.rojo },
});
