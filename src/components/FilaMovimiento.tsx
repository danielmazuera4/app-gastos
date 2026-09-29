import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Movimiento } from '../db/movimientos';
import { colores, fuentes } from '../theme';
import { formatoPlataConSigno } from '../utils/formato';
import { iconoDeCategoria } from './iconos';

type Props = {
  movimiento: Movimiento;
  ultimo?: boolean;
  onLongPress?: () => void;
};

export function FilaMovimiento({ movimiento, ultimo, onLongPress }: Props) {
  const esIngreso = movimiento.tipo === 'ingreso';
  const color = esIngreso ? colores.verde : colores.rojo;
  const titulo = movimiento.descripcion || movimiento.categoria || (esIngreso ? 'Ingreso' : 'Gasto');

  return (
    <Pressable
      onLongPress={onLongPress}
      style={[estilos.fila, !ultimo && estilos.separador]}
      accessibilityHint="Mantén presionado para borrar"
    >
      <View style={[estilos.icono, { backgroundColor: esIngreso ? colores.verdeSuave : colores.rojoSuave }]}>
        <MaterialCommunityIcons name={iconoDeCategoria(movimiento.categoria, movimiento.tipo)} size={20} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={estilos.titulo} numberOfLines={1}>
          {titulo}
        </Text>
        <Text style={estilos.categoria}>{movimiento.categoria ?? (esIngreso ? 'Ingreso' : 'Sin categoría')}</Text>
      </View>
      <Text style={[estilos.monto, { color }]}>{formatoPlataConSigno(movimiento.monto, movimiento.tipo)}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  separador: { borderBottomWidth: 1, borderBottomColor: colores.pista },
  icono: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontFamily: fuentes.semi, fontSize: 15, color: colores.texto },
  categoria: { fontFamily: fuentes.normal, fontSize: 13, color: colores.suave },
  monto: { fontFamily: fuentes.negrita, fontSize: 15 },
});
