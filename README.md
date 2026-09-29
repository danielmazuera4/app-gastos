# Mis Gastos

App Android para llevar la plata: cuentas (BBVA, Nequi, efectivo…), ingresos y gastos por categoría, y deudas con sus fechas de pago. Todo se guarda en el celular (SQLite), no necesita internet ni servidor.

Hecha con **Expo SDK 57**, **Expo Router** y **expo-sqlite**.

## Qué hace

- **Inicio:** total disponible, lo que entró y lo que gastaste en el mes, gastos por categoría y resumen de deudas.
- **Cuentas:** una tarjeta por cuenta con su saldo. Al tocarla ves el historial y puedes añadir saldo o registrar un gasto.
- **Movimientos:** gasto o ingreso con monto, cuenta, categoría, descripción y fecha. Mantén presionado un movimiento para borrarlo.
- **Deudas:** cuánto debes, el próximo pago y cuándo terminas de pagar. Al registrar un pago se descuenta de la cuenta que elijas.

Los saldos nunca se guardan a mano: siempre se calculan como `saldo_inicial + ingresos − gastos`, así no se descuadran.

## Correr en desarrollo

```bash
npm install
npx expo start
```

Escanea el QR con **Expo Go** en el celular.

## Sacar el APK

```bash
npm install -g eas-cli   # o usa npx eas-cli@latest
eas login
eas build -p android --profile preview
```

Al terminar, EAS te da un link para descargar el `.apk` e instalarlo en el celular.

## Estructura

```
app/                      ← pantallas (Expo Router)
  _layout.tsx             ← fuentes, base de datos y navegación
  (tabs)/                 ← Inicio, Cuentas, Deudas + botón "+"
  cuenta/[id].tsx         ← detalle de cuenta
  cuenta/nueva.tsx        ← crear cuenta
  movimiento/nuevo.tsx    ← registrar gasto / ingreso
  deuda/nueva.tsx         ← crear deuda o registrar pago (?pagar=<id>)
src/
  db/                     ← tablas y consultas SQLite
  components/             ← tarjetas, filas, formularios
  utils/formato.ts        ← formato de plata y fechas
  theme.ts                ← colores y tipografía
```

## Base de datos

| Tabla | Campos |
|---|---|
| `cuentas` | id, nombre, color, saldo_inicial |
| `categorias` | id, nombre, tipo |
| `movimientos` | id, cuenta_id, categoria_id, tipo, monto, descripcion, fecha |
| `deudas` | id, nombre, monto_total, cuota, dia_pago, fecha_fin |
| `pagos_deuda` | id, deuda_id, movimiento_id, monto, fecha |

Los montos se guardan en pesos enteros y las fechas como `AAAA-MM-DD`.

> Los datos viven solo en el celular: si desinstalas la app se pierden.
