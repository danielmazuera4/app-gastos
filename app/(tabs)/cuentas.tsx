import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Boton } from '../../src/components/Formulario';
import { TarjetaCuenta } from '../../src/components/TarjetaCuenta';
import { agruparCuentas, listarCuentas, totalDisponible, type Cuenta } from '../../src/db/cuentas';
import { colores, fuentes } from '../../src/theme';
import { formatoPlata } from '../../src/utils/formato';

export default function Cuentas() {
  const db = useSQLiteContext();
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);

  useFocusEffect(
    useCallback(() => {
      let activo = true;
      listarCuentas(db).then((c) => activo && setCuentas(c));
      return () => {
        activo = false;
      };
    }, [db]),
  );

  return (
    <SafeAreaView edges={['top']} style={estilos.pantalla}>
      <ScrollView contentContainerStyle={estilos.contenido}>
        <View style={{ gap: 2 }}>
          <Text style={estilos.titulo}>Cuentas</Text>
          <Text style={estilos.suave}>
            Total: {formatoPlata(totalDisponible(cuentas))} en {cuentas.length}{' '}
            {cuentas.length === 1 ? 'cuenta' : 'cuentas'}
          </Text>
        </View>

        {agruparCuentas(cuentas).map((g) => (
          <View key={g.nombre} style={{ gap: 12 }}>
            <View style={estilos.cabeceraGrupo}>
              <Text style={estilos.nombreGrupo}>{g.nombre.toUpperCase()}</Text>
              <Text style={estilos.totalGrupo}>{formatoPlata(g.total)}</Text>
            </View>
            {g.cuentas.map((c) => (
              <TarjetaCuenta key={c.id} cuenta={c} onPress={() => router.push(`/cuenta/${c.id}`)} />
            ))}
          </View>
        ))}

        <Boton titulo="+ Nueva cuenta" variante="borde" onPress={() => router.push('/cuenta/nueva')} />
      </ScrollView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenido: { padding: 20, paddingTop: 16, gap: 16 },
  titulo: { fontFamily: fuentes.titulo, fontSize: 28, color: colores.texto },
  suave: { fontFamily: fuentes.normal, fontSize: 14, color: colores.suave },
  cabeceraGrupo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  nombreGrupo: { fontFamily: fuentes.negrita, fontSize: 13, color: colores.suave, letterSpacing: 0.6 },
  totalGrupo: { fontFamily: fuentes.negrita, fontSize: 14, color: colores.texto },
});
