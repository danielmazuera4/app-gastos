import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { Fraunces_700Bold } from '@expo-google-fonts/fraunces';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';

import { AvisosDePago } from '../src/components/AvisosDePago';
import { migrarBaseDeDatos } from '../src/db/schema';
import { colores } from '../src/theme';

export default function RootLayout() {
  const [fuentesListas] = useFonts({
    Fraunces_700Bold,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
  });

  if (!fuentesListas) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.fondo }}>
        <ActivityIndicator color={colores.verde} />
      </View>
    );
  }

  return (
    <SQLiteProvider databaseName="gastos.db" onInit={migrarBaseDeDatos} options={{ enableChangeListener: true }}>
      <StatusBar style="dark" />
      <AvisosDePago />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colores.fondo } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="cuenta/[id]" />
        <Stack.Screen name="tarjeta/[id]" />
        <Stack.Screen name="movimiento/nuevo" options={{ presentation: 'modal' }} />
        <Stack.Screen name="cuenta/nueva" options={{ presentation: 'modal' }} />
        <Stack.Screen name="deuda/nueva" options={{ presentation: 'modal' }} />
      </Stack>
    </SQLiteProvider>
  );
}
