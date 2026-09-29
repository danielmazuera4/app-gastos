import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import type { Cuenta } from '../db/cuentas';
import { colores, fuentes, radio } from '../theme';
import { formatoPlata } from '../utils/formato';

/** Campo de texto con su etiqueta. */
export function Campo({ etiqueta, ayuda, ...props }: TextInputProps & { etiqueta: string; ayuda?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <TextInput placeholderTextColor="#8A8D86" style={estilos.campo} accessibilityLabel={etiqueta} {...props} />
      {ayuda ? <Text style={estilos.ayuda}>{ayuda}</Text> : null}
    </View>
  );
}

export function Etiqueta({ children }: { children: ReactNode }) {
  return <Text style={estilos.etiqueta}>{children}</Text>;
}

type BotonProps = {
  titulo: string;
  onPress: () => void;
  variante?: 'principal' | 'peligro' | 'borde';
  deshabilitado?: boolean;
};

export function Boton({ titulo, onPress, variante = 'principal', deshabilitado }: BotonProps) {
  const fondo = variante === 'principal' ? colores.verde : variante === 'peligro' ? colores.rojo : 'transparent';
  const texto = variante === 'borde' ? colores.verde : colores.blanco;
  return (
    <Pressable
      onPress={onPress}
      disabled={deshabilitado}
      accessibilityRole="button"
      style={({ pressed }) => [
        estilos.boton,
        { backgroundColor: fondo, opacity: deshabilitado ? 0.45 : pressed ? 0.85 : 1 },
        variante === 'borde' && { borderWidth: 2, borderColor: colores.bordeCampo, borderStyle: 'dashed' },
      ]}
    >
      <Text style={[estilos.textoBoton, { color: texto }]}>{titulo}</Text>
    </Pressable>
  );
}

/** Chip seleccionable (categorías, fechas rápidas…). */
export function Chip({
  texto,
  activo,
  onPress,
  colorActivo = colores.rojo,
  fondoActivo = colores.rojoSuave,
}: {
  texto: string;
  activo: boolean;
  onPress: () => void;
  colorActivo?: string;
  fondoActivo?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: activo }}
      style={[
        estilos.chip,
        activo ? { borderWidth: 2, borderColor: colorActivo, backgroundColor: fondoActivo } : null,
      ]}
    >
      <Text style={[estilos.textoChip, activo && { fontFamily: fuentes.negrita, color: colorActivo }]}>{texto}</Text>
    </Pressable>
  );
}

/** Lista horizontal de cuentas para escoger de cuál sale o entra la plata. */
export function SelectorCuenta({
  cuentas,
  seleccionada,
  onSeleccionar,
}: {
  cuentas: Cuenta[];
  seleccionada: number | null;
  onSeleccionar: (id: number) => void;
}) {
  return (
    <View style={{ gap: 8 }}>
      {cuentas.map((c) => {
        const activa = c.id === seleccionada;
        return (
          <Pressable
            key={c.id}
            onPress={() => onSeleccionar(c.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected: activa }}
            style={[estilos.opcionCuenta, activa && { borderWidth: 2, borderColor: c.color }]}
          >
            <View style={[estilos.punto, { backgroundColor: c.color }]} />
            <Text style={estilos.nombreCuenta}>{c.nombre}</Text>
            <Text style={estilos.saldoCuenta}>{formatoPlata(c.saldo)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  etiqueta: { fontFamily: fuentes.semi, fontSize: 14, color: colores.texto },
  ayuda: { fontFamily: fuentes.normal, fontSize: 13, color: colores.suave },
  campo: {
    height: 52,
    borderWidth: 1,
    borderColor: colores.bordeCampo,
    borderRadius: radio.campo,
    backgroundColor: colores.superficie,
    paddingHorizontal: 14,
    fontFamily: fuentes.normal,
    fontSize: 15,
    color: colores.texto,
  },
  boton: { height: 56, borderRadius: radio.tarjeta, alignItems: 'center', justifyContent: 'center' },
  textoBoton: { fontFamily: fuentes.negrita, fontSize: 16 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colores.bordeCampo,
    borderRadius: 12,
    backgroundColor: colores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoChip: { fontFamily: fuentes.media, fontSize: 14, color: colores.texto },
  opcionCuenta: {
    height: 52,
    borderWidth: 1,
    borderColor: colores.bordeCampo,
    borderRadius: radio.campo,
    backgroundColor: colores.superficie,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  punto: { width: 14, height: 14, borderRadius: 7 },
  nombreCuenta: { flex: 1, fontFamily: fuentes.semi, fontSize: 15, color: colores.texto },
  saldoCuenta: { fontFamily: fuentes.normal, fontSize: 14, color: colores.suave },
});
