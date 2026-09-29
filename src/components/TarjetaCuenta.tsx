import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Cuenta } from '../db/cuentas';
import { colores, fuentes, radio } from '../theme';
import { formatoPlata } from '../utils/formato';

type Props = {
  cuenta: Cuenta;
  onPress?: () => void;
};

export function TarjetaCuenta({ cuenta, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${cuenta.nombre}, saldo ${formatoPlata(cuenta.saldo)}`}
      style={({ pressed }) => [estilos.tarjeta, { backgroundColor: cuenta.color, opacity: pressed ? 0.9 : 1 }]}
    >
      <Text style={estilos.nombre}>{cuenta.nombre}</Text>
      <View style={{ gap: 2 }}>
        <Text style={estilos.etiqueta}>Saldo</Text>
        <Text style={estilos.saldo}>{formatoPlata(cuenta.saldo)}</Text>
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    height: 128,
    borderRadius: radio.grande,
    paddingHorizontal: 20,
    paddingVertical: 18,
    justifyContent: 'space-between',
  },
  nombre: { color: colores.blanco, fontFamily: fuentes.negrita, fontSize: 16, letterSpacing: 0.5 },
  etiqueta: { color: colores.blanco, opacity: 0.85, fontFamily: fuentes.normal, fontSize: 12 },
  saldo: { color: colores.blanco, fontFamily: fuentes.titulo, fontSize: 30 },
});
