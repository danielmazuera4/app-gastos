import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BarraCategoria } from '../../src/components/BarraCategoria';
import { filtrarMovimientos, FiltroCuentas, filtroValido, ResumenPorCuenta, type Filtro } from '../../src/components/FiltroCuentas';
import { Boton } from '../../src/components/Formulario';
import { agruparCuentas, listarCuentas, totalDisponible, type Cuenta } from '../../src/db/cuentas';
import { listarDeudasYTarjetas, resumirDeudas, type ResumenDeudas } from '../../src/db/deudas';
import { listarMovimientosEnRango, type MovimientoConCuenta } from '../../src/db/movimientos';
import { colores, fuentes, radio } from '../../src/theme';
import { formatoFecha, formatoMesAnio, formatoPlata, mesActual, ultimoDiaDelMes } from '../../src/utils/formato';

export default function Inicio() {
  const db = useSQLiteContext();
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [movimientosMes, setMovimientosMes] = useState<MovimientoConCuenta[]>([]);
  const [filtroElegido, setFiltro] = useState<Filtro>('todo');
  const [deudas, setDeudas] = useState<ResumenDeudas | null>(null);
  const [cargado, setCargado] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let activo = true;
      (async () => {
        const m = mesActual();
        const [anio, numMes] = m.split('-').map(Number);
        const fin = `${m}-${String(ultimoDiaDelMes(anio, numMes - 1)).padStart(2, '0')}`;
        const [c, movs, d] = await Promise.all([
          listarCuentas(db),
          listarMovimientosEnRango(db, `${m}-01`, fin),
          listarDeudasYTarjetas(db),
        ]);
        if (!activo) return;
        setCuentas(c);
        setMovimientosMes(movs);
        setDeudas(resumirDeudas(d.deudas, d.tarjetas));
        setCargado(true);
      })();
      return () => {
        activo = false;
      };
    }, [db]),
  );

  const filtro = filtroValido(cuentas, filtroElegido);

  // Lo del mes, solo de la cuenta o grupo escogido, para que no se mezclen.
  const { mes, categorias } = useMemo(() => {
    const visibles = filtrarMovimientos(movimientosMes, cuentas, filtro);
    const porCategoria = new Map<string, number>();
    let ingresos = 0;
    let gastos = 0;
    for (const m of visibles) {
      if (m.tipo === 'ingreso') {
        ingresos += m.monto;
      } else {
        gastos += m.monto;
        const nombre = m.categoria ?? 'Sin categoría';
        porCategoria.set(nombre, (porCategoria.get(nombre) ?? 0) + m.monto);
      }
    }
    return {
      mes: { ingresos, gastos },
      categorias: [...porCategoria.entries()]
        .map(([nombre, total]) => ({ nombre, total }))
        .sort((a, b) => b.total - a.total),
    };
  }, [movimientosMes, cuentas, filtro]);

  if (cargado && cuentas.length === 0) {
    return (
      <SafeAreaView edges={['top']} style={estilos.pantalla}>
        <View style={estilos.vacio}>
          <Text style={estilos.titulo}>Tu plata</Text>
          <Text style={estilos.textoVacio}>
            Empieza creando tus cuentas: BBVA, Nequi, efectivo… con lo que tienes hoy en cada una.
          </Text>
          <Boton titulo="Crear mi primera cuenta" onPress={() => router.push('/cuenta/nueva')} />
        </View>
      </SafeAreaView>
    );
  }

  const maximo = categorias[0]?.total ?? 0;
  const grupos = agruparCuentas(cuentas);

  return (
    <SafeAreaView edges={['top']} style={estilos.pantalla}>
      <ScrollView contentContainerStyle={estilos.contenido}>
        <Text style={estilos.titulo}>Tu plata</Text>

        <View style={estilos.total}>
          <Text style={estilos.totalEtiqueta}>Disponible en todas tus cuentas</Text>
          <Text style={estilos.totalValor}>{formatoPlata(totalDisponible(cuentas))}</Text>
          <View style={estilos.chips}>
            {grupos.length > 1
              ? grupos.map((g) => (
                  <Text key={g.nombre} style={estilos.chipCuenta}>
                    {g.nombre} {formatoPlata(g.total)}
                  </Text>
                ))
              : cuentas.map((c) => (
                  <Text key={c.id} style={estilos.chipCuenta}>
                    {c.nombre} {formatoPlata(c.saldo)}
                  </Text>
                ))}
          </View>
        </View>

        <FiltroCuentas cuentas={cuentas} valor={filtro} onCambiar={setFiltro} />

        <View style={estilos.fila}>
          <View style={[estilos.tarjeta, { flex: 1, gap: 4 }]}>
            <Text style={estilos.suave}>Entró este mes</Text>
            <Text style={[estilos.cifra, { color: colores.verde }]}>+{formatoPlata(mes.ingresos)}</Text>
          </View>
          <View style={[estilos.tarjeta, { flex: 1, gap: 4 }]}>
            <Text style={estilos.suave}>Gastaste este mes</Text>
            <Text style={[estilos.cifra, { color: colores.rojo }]}>−{formatoPlata(mes.gastos)}</Text>
          </View>
        </View>

        {filtro === 'todo' && cuentas.length > 1 ? <ResumenPorCuenta movs={movimientosMes} cuentas={cuentas} /> : null}

        <View style={[estilos.tarjeta, { gap: 12 }]}>
          <Text style={estilos.subtitulo}>¿En qué se te va la plata?</Text>
          {categorias.length === 0 ? (
            <Text style={estilos.suave}>Aún no has registrado gastos este mes.</Text>
          ) : (
            categorias.map((c) => <BarraCategoria key={c.nombre} nombre={c.nombre} total={c.total} maximo={maximo} />)
          )}
        </View>

        <Pressable style={[estilos.tarjeta, { gap: 6 }]} onPress={() => router.navigate('/deudas')}>
          <View style={estilos.filaEntre}>
            <Text style={estilos.subtitulo}>Deudas</Text>
            <Text style={[estilos.cifra, { fontSize: 18, color: deudas?.totalPendiente ? colores.rojo : colores.verde }]}>
              {formatoPlata(deudas?.totalPendiente ?? 0)}
            </Text>
          </View>
          {deudas?.proximo ? (
            <Text style={estilos.suave}>
              Próximo pago: {formatoFecha(deudas.proximo.fecha)} · {deudas.proximo.nombre}{' '}
              {formatoPlata(deudas.proximo.monto)}
            </Text>
          ) : (
            <Text style={estilos.suave}>{deudas?.totalPendiente ? 'Sin fechas de pago' : 'No debes nada'}</Text>
          )}
          {deudas?.libreEn ? (
            <Text style={estilos.suave}>Terminas de pagar todo en {formatoMesAnio(deudas.libreEn).toLowerCase()}</Text>
          ) : null}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenido: { padding: 20, paddingTop: 16, gap: 14 },
  titulo: { fontFamily: fuentes.titulo, fontSize: 28, color: colores.texto },
  subtitulo: { fontFamily: fuentes.negrita, fontSize: 16, color: colores.texto },
  total: { backgroundColor: colores.verde, borderRadius: radio.grande, paddingHorizontal: 20, paddingVertical: 18, gap: 6 },
  totalEtiqueta: { fontFamily: fuentes.normal, fontSize: 13, color: colores.blanco, opacity: 0.9 },
  totalValor: { fontFamily: fuentes.titulo, fontSize: 38, color: colores.blanco },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  chipCuenta: {
    fontFamily: fuentes.media,
    fontSize: 12,
    color: colores.blanco,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fila: { flexDirection: 'row', gap: 12 },
  filaEntre: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  tarjeta: {
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.tarjeta,
    padding: 16,
  },
  suave: { fontFamily: fuentes.normal, fontSize: 14, color: colores.suave },
  cifra: { fontFamily: fuentes.negrita, fontSize: 20 },
  vacio: { flex: 1, padding: 24, justifyContent: 'center', gap: 16 },
  textoVacio: { fontFamily: fuentes.normal, fontSize: 16, color: colores.suave, lineHeight: 22 },
});
