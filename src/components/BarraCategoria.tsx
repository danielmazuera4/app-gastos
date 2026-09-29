import { StyleSheet, Text, View } from 'react-native';

import { colores, fuentes } from '../theme';
import { formatoPlata } from '../utils/formato';

type Props = {
  nombre: string;
  total: number;
  /** El valor más alto de la lista, para calcular el ancho de la barra. */
  maximo: number;
  color?: string;
};

export function BarraCategoria({ nombre, total, maximo, color = colores.rojo }: Props) {
  const ancho = maximo > 0 ? Math.max((total / maximo) * 100, 3) : 0;
  return (
    <View style={{ gap: 5 }}>
      <View style={estilos.fila}>
        <Text style={estilos.nombre}>{nombre}</Text>
        <Text style={estilos.total}>{formatoPlata(total)}</Text>
      </View>
      <View style={estilos.pista}>
        <View style={[estilos.relleno, { width: `${ancho}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', justifyContent: 'space-between' },
  nombre: { fontFamily: fuentes.normal, fontSize: 14, color: colores.texto },
  total: { fontFamily: fuentes.semi, fontSize: 14, color: colores.texto },
  pista: { height: 8, borderRadius: 4, backgroundColor: colores.pista, overflow: 'hidden' },
  relleno: { height: 8, borderRadius: 4 },
});
