# Mis Gastos

App Android para llevar la plata: cuentas (BBVA, Nequi, efectivo…), ingresos y gastos por categoría, y deudas con sus fechas de pago. Todo se guarda en el celular (SQLite), no necesita internet ni servidor.

Hecha con **Expo SDK 57**, **Expo Router** y **expo-sqlite**.

## Qué hace

- **Inicio:** total disponible (por grupo: Personal, emprendimiento…), lo que entró y lo que gastaste en el mes, gastos por categoría y resumen de deudas.
- **Cuentas:** agrupadas (ej. *Personal* y *Anala Joyería*), cada grupo con su total. Al tocar una cuenta ves el historial y puedes añadir saldo o registrar un gasto.
- **Movimientos:** gasto o ingreso con monto, cuenta, categoría, descripción y fecha. Mantén presionado un movimiento para borrarlo.
- **Gastos:** por mes, 1ª quincena (1–15) o 2ª quincena (16–fin de mes). Muestra cuánto gastaste, cuánto entró, lo que te quedó, el total por categoría y la lista día por día.
- **Deudas:** cuánto debes, cada cuánto pagas (mensual o quincenal), el próximo pago y cuándo terminas. Al registrar un pago se descuenta de la cuenta que elijas.
- **Avisos de pago (notificaciones locales, sin servidor ni Firebase):** a las 8 a. m. te avisa el resumen de la quincena (días 1 y 16), 3 días antes, un día antes y el mismo día de cada pago, y al día siguiente si no registraste el pago. Se reprograman solos al abrir la app o al registrar un pago.
- **Pagos fijos:** dentro de Deudas (botones *Deudas | Pagos fijos*). Arriendo, plan del celular, suscripciones… mensuales, quincenales o anuales, con su categoría y cuenta. Muestra el total del mes, lo pagado, lo que falta y los atrasados. No suman en "Debes en total" pero sí avisan.
- **Tarjeta de crédito:** agrupa las compras a cuotas (lavadora, tenis…) con la cuota en la que vas y cuándo terminas. El pago de la tarjeta sale de una cuenta y se reparte entre las compras.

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

## Actualizaciones sin reinstalar (EAS Update)

La app trae `expo-updates`: los cambios de código llegan solos al abrir la app, sin sacar otro APK.

**Configuración inicial (una sola vez, con tu cuenta de Expo):**

```bash
npx eas-cli@latest login
npx eas-cli@latest init              # crea el proyecto y guarda el projectId en app.json
npx eas-cli@latest update:configure  # agrega la URL de actualizaciones en app.json
git add app.json && git commit -m "Configurar EAS" && git push
```

Después de eso, saca el APK (`eas build -p android --profile preview`) e instálalo. Ese APK queda escuchando el canal `preview`.

**Publicar un cambio:**

```bash
npm run update -- --message "Qué cambió"
```

Al abrir la app, espera hasta 5 segundos a que baje la actualización. Si no alcanza, la aplica la siguiente vez que la abras.

**Cuándo sí toca APK nuevo:** si se agrega una librería con código nativo o se cambia algo nativo en `app.json` (permisos, ícono, nombre del paquete). En ese caso sube `version` en `app.json` (ej. `1.0.0` → `1.1.0`) y vuelve a correr `eas build`. La versión define qué APKs reciben qué actualizaciones (`runtimeVersion` = `appVersion`).

## Estructura

```
app/                      ← pantallas (Expo Router)
  _layout.tsx             ← fuentes, base de datos y navegación
  (tabs)/                 ← Inicio, Cuentas, botón "+", Gastos, Deudas
  cuenta/[id].tsx         ← detalle de cuenta
  cuenta/nueva.tsx        ← crear cuenta (con grupo)
  movimiento/nuevo.tsx    ← registrar gasto / ingreso
  tarjeta/[id].tsx        ← detalle de tarjeta de crédito
  deuda/nueva.tsx         ← crear deuda/tarjeta, pagar (?pagar=), nueva compra (?tarjeta=), pagar tarjeta (?pagarTarjeta=)
src/
  db/                     ← tablas y consultas SQLite
  notificaciones/         ← qué avisar y cuándo (plan.ts) y programación en el celular (index.ts)
  components/             ← tarjetas, filas, formularios
  utils/formato.ts        ← formato de plata y fechas
  theme.ts                ← colores y tipografía
```

## Base de datos

| Tabla | Campos |
|---|---|
| `cuentas` | id, nombre, color, grupo, saldo_inicial |
| `categorias` | id, nombre, tipo |
| `movimientos` | id, cuenta_id, categoria_id, tipo, monto, descripcion, fecha |
| `tarjetas` | id, nombre, dia_pago, creada |
| `deudas` | id, nombre, monto_total, cuota, dia_pago, frecuencia, fecha_fin, tarjeta_id (si es compra de una tarjeta), creada |
| `pagos_deuda` | id, deuda_id, movimiento_id, monto, fecha |
| `pagos_fijos` | id, nombre, monto, frecuencia (mensual/quincenal/anual), dia_pago, mes_pago, categoria_id, cuenta_id, creada |
| `pagos_fijos_registro` | id, pago_fijo_id, movimiento_id, periodo (vencimiento que cubre), fecha |

Los montos se guardan en pesos enteros y las fechas como `AAAA-MM-DD`. La base de datos se migra sola al abrir la app (`PRAGMA user_version`), así una actualización no borra los datos.

> Los datos viven solo en el celular: si desinstalas la app se pierden.
