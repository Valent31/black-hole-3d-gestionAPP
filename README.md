# Ventas 3D

App Android para registrar ventas y controlar el stock de un emprendimiento de impresión 3D que vende en ferias.
Funciona sin conexión: los datos viven en el propio celular (SQLite) y se respaldan en Google Drive.

## Qué hace
- **Vender:** carrito con color, combos (ej. 3 por $5.000), medio de pago y ajuste del total cobrado.
- **Stock:** stock por producto o por color, mínimos con aviso, sumar o contar, productos desactivables, y control de **filamento** (rollos, aviso de compra).
- **Pedidos:** pedidos a medida por etapas (Pendiente, Listo, Entregado). Al entregar se convierte en venta.
- **Reportes:** ventas, ganancia, combos, qué imprimir, más vendidos, rentabilidad, indicadores, filtros por feria y fechas.
- **Más:** tema claro/oscuro, umbrales de indicadores, ferias, exportar CSV y copia de seguridad en Drive.

## Tecnologías
React Native con Expo, TypeScript, `expo-sqlite`, `react-native-safe-area-context`,
`@react-native-google-signin/google-signin` y la API de Google Drive. APK compilado con EAS Build.

## Estructura
- `App.tsx`: pantallas y navegación.
- `src/db.ts`: base de datos, reglas de negocio y reportes.
- `src/backup.ts`: copia de seguridad y restauración en Drive.
- `src/seed.ts`: datos iniciales (**no se sube**; usa `src/seed.example.ts` como modelo).
- `assets/`: ícono de la app.

## Puesta en marcha
1. Instala Node.js y crea el proyecto: `npx create-expo-app@latest ventas3d --template blank-typescript`.
2. Dentro del proyecto: `npx expo install expo-sqlite react-native-safe-area-context` y `npm install @react-native-google-signin/google-signin`.
3. Copia los archivos de este repositorio sobre el proyecto y crea los datos iniciales: `copy src\seed.example.ts src\seed.ts`.
4. Copia de seguridad en Drive: en Google Cloud crea un proyecto, activa Google Drive API, configura la pantalla de consentimiento
   (con tu correo como usuario de prueba) y crea dos ID de cliente OAuth: uno **web** y uno **Android**
   (paquete `com.blackhole3d.ventas` + huella SHA-1 de la clave de firma de EAS). Pega el ID web en `WEB_CLIENT_ID` de `src/backup.ts`.
5. Revisa el código: `npx tsc --noEmit`.
6. Compila el APK: `eas build -p android --profile preview`
   (si git da problemas en Windows: `$env:EAS_NO_VCS = "1"` antes del comando).

## Notas
- Las actualizaciones se instalan **encima** de la app anterior, sin desinstalar, para no perder los datos.
- Antes de actualizar, hacer una copia desde Más → Hacer copia ahora.
- Nunca subir claves de firma (`.jks`, `.keystore`), archivos `client_secret_*.json` ni archivos `.env`.
