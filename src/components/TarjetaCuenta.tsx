import { Pressable, StyleSheet, Text } from 'react-native';

import { colores, fuentes, radio } from '../theme';
import { formatoPlata } from '../utils/formato';

type Props = {
  cuenta: { nombre: string; color: string; saldo: number };
  onPress?: () => void;
};

export function TarjetaCuenta({ cuenta, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${cuenta.nombre}, saldo ${formatoPlata(cuenta.saldo)}`}
      style={({ pressed }) => [estilos.tarjeta, { backgroundColor: cuenta.color, opacity: pressed ? 0.9 : 1 }]}
    >
      <Text style={estilos.nombre} numberOfLines={1}>
        {cuenta.nombre}
      </Text>
      <Text style={estilos.saldo}>{formatoPlata(cuenta.saldo)}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    height: 76,
    borderRadius: radio.tarjeta,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  nombre: { flex: 1, color: colores.blanco, fontFamily: fuentes.negrita, fontSize: 16 },
  saldo: { color: colores.blanco, fontFamily: fuentes.titulo, fontSize: 24 },
});
