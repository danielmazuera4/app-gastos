import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ListaPagosFijos } from '../../src/components/PagosFijos';
import { ResumenTarjetaCredito } from '../../src/components/TarjetaCredito';
import { TarjetaDeuda } from '../../src/components/TarjetaDeuda';
import { eliminarDeuda, listarDeudasYTarjetas, resumirDeudas, type Deuda, type Tarjeta } from '../../src/db/deudas';
import { eliminarPagoFijo, listarPagosFijos, type PagoFijo } from '../../src/db/pagosFijos';
import { colores, fuentes, radio } from '../../src/theme';
import { formatoFecha, formatoMesAnio, formatoPlata } from '../../src/utils/formato';

type Elemento = { tipo: 'deuda'; deuda: Deuda } | { tipo: 'tarjeta'; tarjeta: Tarjeta };

export default function Deudas() {
  const db = useSQLiteContext();
  const [datos, setDatos] = useState<{ deudas: Deuda[]; tarjetas: Tarjeta[] }>({ deudas: [], tarjetas: [] });
  const [fijos, setFijos] = useState<PagoFijo[]>([]);
  const [seccion, setSeccion] = useState<'deudas' | 'fijos'>('deudas');

  const cargar = useCallback(async () => {
    const [d, f] = await Promise.all([listarDeudasYTarjetas(db), listarPagosFijos(db)]);
    setDatos(d);
    setFijos(f);
  }, [db]);

  const borrarFijo = (p: PagoFijo) => {
    Alert.alert(
      `¿Borrar "${p.nombre}"?`,
      'Deja de aparecer y de avisarte. Los pagos que ya registraste se quedan en tus cuentas.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar',
          style: 'destructive',
          onPress: async () => {
            await eliminarPagoFijo(db, p.id);
            cargar();
          },
        },
      ],
    );
  };

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar]),
  );

  const resumen = resumirDeudas(datos.deudas, datos.tarjetas);

  // Deudas y tarjetas juntas, ordenadas por el próximo pago; las ya pagadas al final.
  const elementos: Elemento[] = [
    ...datos.deudas.map((deuda) => ({ tipo: 'deuda' as const, deuda })),
    ...datos.tarjetas.map((tarjeta) => ({ tipo: 'tarjeta' as const, tarjeta })),
  ].sort((a, b) => {
    const pa = a.tipo === 'deuda' ? a.deuda : a.tarjeta;
    const pb = b.tipo === 'deuda' ? b.deuda : b.tarjeta;
    if (pa.pendiente > 0 !== pb.pendiente > 0) return pa.pendiente > 0 ? -1 : 1;
    return (pa.proximoPago ?? '9999').localeCompare(pb.proximoPago ?? '9999');
  });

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
          <Pressable
            style={estilos.botonNueva}
            onPress={() =>
              seccion === 'deudas'
                ? router.push('/deuda/nueva')
                : router.push({ pathname: '/deuda/nueva', params: { fijo: 'nuevo' } })
            }
            accessibilityRole="button"
          >
            <Text style={estilos.textoNueva}>{seccion === 'deudas' ? '+ Nueva deuda' : '+ Nuevo pago fijo'}</Text>
          </Pressable>
        </View>

        <View style={estilos.segmento}>
          {(
            [
              ['deudas', 'Deudas'],
              ['fijos', 'Pagos fijos'],
            ] as const
          ).map(([clave, texto]) => {
            const activo = seccion === clave;
            return (
              <Pressable
                key={clave}
                onPress={() => setSeccion(clave)}
                accessibilityRole="tab"
                accessibilityState={{ selected: activo }}
                style={[estilos.opcion, activo && { backgroundColor: colores.texto }]}
              >
                <Text style={[estilos.textoOpcion, activo && { color: colores.blanco, fontFamily: fuentes.negrita }]}>
                  {texto}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {seccion === 'fijos' ? (
          <ListaPagosFijos
            pagos={fijos}
            onPagar={(p) => router.push({ pathname: '/deuda/nueva', params: { pagarFijo: String(p.id) } })}
            onBorrar={borrarFijo}
          />
        ) : (
          <>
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
                    {resumen.totalPendiente === 0
                      ? '¡Ya!'
                      : resumen.libreEn
                        ? formatoMesAnio(resumen.libreEn)
                        : 'Sin fecha'}
                  </Text>
                </View>
              </View>
            </View>

            {elementos.length === 0 ? (
              <Text style={[estilos.suave, { textAlign: 'center', marginTop: 12 }]}>
                No tienes deudas registradas. Agrega una deuda o tu tarjeta de crédito con el botón de arriba.
              </Text>
            ) : (
              elementos.map((e) =>
                e.tipo === 'deuda' ? (
                  <TarjetaDeuda
                    key={`d-${e.deuda.id}`}
                    deuda={e.deuda}
                    destacada={resumen.proximo?.clave === `d-${e.deuda.id}`}
                    onPagar={() => router.push({ pathname: '/deuda/nueva', params: { pagar: String(e.deuda.id) } })}
                    onLongPress={() => confirmarBorrado(e.deuda)}
                  />
                ) : (
                  <ResumenTarjetaCredito
                    key={`t-${e.tarjeta.id}`}
                    tarjeta={e.tarjeta}
                    destacada={resumen.proximo?.clave === `t-${e.tarjeta.id}`}
                    onPress={() => router.push(`/tarjeta/${e.tarjeta.id}`)}
                  />
                ),
              )
            )}
          </>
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
  botonNueva: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colores.texto,
    justifyContent: 'center',
  },
  textoNueva: { fontFamily: fuentes.negrita, fontSize: 14, color: colores.blanco },
  segmento: { flexDirection: 'row', backgroundColor: '#E7E2D6', borderRadius: 14, padding: 4, gap: 4 },
  opcion: { flex: 1, height: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  textoOpcion: { fontFamily: fuentes.semi, fontSize: 15, color: '#3F433E' },
  tarjeta: {
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 18,
    padding: 16,
  },
  total: { fontFamily: fuentes.titulo, fontSize: 34 },
  fila: { flexDirection: 'row', gap: 10 },
  dato: {
    flex: 1,
    backgroundColor: colores.fondo,
    borderRadius: radio.campo - 2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 2,
  },
  valorDato: { fontFamily: fuentes.negrita, fontSize: 15, color: colores.texto },
  suave: { fontFamily: fuentes.normal, fontSize: 14, color: colores.suave },
});
