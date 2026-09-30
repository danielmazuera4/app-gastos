import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type { Cuenta } from '../db/cuentas';
import { colores, fuentes, radio } from '../theme';
import { formatoPlata } from '../utils/formato';
import { opcionesFiltro, porCuenta, type Filtro, type MovimientoBasico } from '../utils/filtroCuentas';
import { Chip } from './Formulario';

export { filtrarMovimientos, filtroValido, type Filtro } from '../utils/filtroCuentas';

/** Botones para escoger qué cuenta o grupo ver. */
export function FiltroCuentas({
  cuentas,
  valor,
  onCambiar,
}: {
  cuentas: Cuenta[];
  valor: Filtro;
  onCambiar: (f: Filtro) => void;
}) {
  if (cuentas.length < 2) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0 }}>
      {opcionesFiltro(cuentas).map((o) => (
        <Chip
          key={o.clave}
          texto={o.texto}
          activo={valor === o.clave}
          onPress={() => onCambiar(o.clave)}
          colorActivo={colores.texto}
          fondoActivo={colores.pista}
        />
      ))}
    </ScrollView>
  );
}

/** Tabla "Por cuenta": una fila por cuenta con lo que entró, lo que salió y la diferencia. */
export function ResumenPorCuenta({ movs, cuentas }: { movs: MovimientoBasico[]; cuentas: Cuenta[] }) {
  const filas = porCuenta(movs, cuentas);
  if (filas.length === 0) return null;
  return (
    <View style={estilos.tarjeta}>
      <Text style={estilos.titulo}>Por cuenta</Text>
      {filas.map((f, i) => (
        <View key={f.cuenta.id} style={[estilos.fila, i < filas.length - 1 && estilos.separador]}>
          <View style={[estilos.punto, { backgroundColor: f.cuenta.color }]} />
          <Text style={estilos.nombre} numberOfLines={1}>
            {f.cuenta.nombre}
          </Text>
          <View style={{ alignItems: 'flex-end' }}>
            {f.entro > 0 ? <Text style={[estilos.cifra, { color: colores.verde }]}>+{formatoPlata(f.entro)}</Text> : null}
            {f.salio > 0 ? <Text style={[estilos.cifra, { color: colores.rojo }]}>−{formatoPlata(f.salio)}</Text> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.tarjeta,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
  },
  titulo: { fontFamily: fuentes.negrita, fontSize: 16, color: colores.texto, marginBottom: 4 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  separador: { borderBottomWidth: 1, borderBottomColor: colores.pista },
  punto: { width: 12, height: 12, borderRadius: 6 },
  nombre: { flex: 1, fontFamily: fuentes.semi, fontSize: 15, color: colores.texto },
  cifra: { fontFamily: fuentes.negrita, fontSize: 14 },
});
