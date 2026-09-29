import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colores, fuentes } from '../../src/theme';

type Icono = ComponentProps<typeof Ionicons>['name'];

const PESTANAS: Record<string, { titulo: string; icono: Icono; iconoActivo: Icono }> = {
  index: { titulo: 'Inicio', icono: 'home-outline', iconoActivo: 'home' },
  cuentas: { titulo: 'Cuentas', icono: 'wallet-outline', iconoActivo: 'wallet' },
  gastos: { titulo: 'Gastos', icono: 'calendar-outline', iconoActivo: 'calendar' },
  deudas: { titulo: 'Deudas', icono: 'document-text-outline', iconoActivo: 'document-text' },
};

/** Barra de abajo: Inicio, Cuentas, botón +, Gastos, Deudas. */
function BarraPestanas({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  const pestana = (nombre: string) => {
    const indice = state.routes.findIndex((r) => r.name === nombre);
    const ruta = state.routes[indice];
    const activa = state.index === indice;
    const info = PESTANAS[nombre];
    const color = activa ? colores.verde : colores.suave;
    return (
      <Pressable
        key={nombre}
        accessibilityRole="tab"
        accessibilityState={{ selected: activa }}
        onPress={() => {
          const evento = navigation.emit({ type: 'tabPress', target: ruta.key, canPreventDefault: true });
          if (!activa && !evento.defaultPrevented) navigation.navigate(ruta.name);
        }}
        style={estilos.pestana}
      >
        <Ionicons name={activa ? info.iconoActivo : info.icono} size={22} color={color} />
        <Text style={[estilos.textoPestana, { color, fontFamily: activa ? fuentes.negrita : fuentes.media }]}>
          {info.titulo}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={[estilos.barra, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      {pestana('index')}
      {pestana('cuentas')}
      <View style={estilos.pestana}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Nuevo movimiento"
          onPress={() => router.push('/movimiento/nuevo')}
          style={({ pressed }) => [estilos.botonMas, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="add" size={28} color={colores.blanco} />
        </Pressable>
      </View>
      {pestana('gastos')}
      {pestana('deudas')}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <BarraPestanas {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="cuentas" />
      <Tabs.Screen name="gastos" />
      <Tabs.Screen name="deudas" />
    </Tabs>
  );
}

const estilos = StyleSheet.create({
  barra: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colores.superficie,
    borderTopWidth: 1,
    borderTopColor: colores.borde,
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  pestana: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 48 },
  textoPestana: { fontSize: 12 },
  botonMas: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colores.verde,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
