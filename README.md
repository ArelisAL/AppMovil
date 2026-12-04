# AppMovil — Fran-Costuras

App móvil Android del taller de costura **Fran-Costuras** con tres perfiles:

- **Costura**: «Mis pedidos», detalle, cambio de estado, toma de medidas, nota y fotos del trabajo.
- **Recepción** (01/12/2026): clientes (registrar, corregir, eliminar, género, historial de medidas
  solo lectura), pedidos (registrar, editar, eliminar, asignar costurera), prendas y cierre del total,
  consumos de tela, abonos y entregas.
- **Administración**: resumen, pedidos (con todo lo de recepción más avanzar estados y anular abonos),
  inventario (agregar, ajustar, editar, foto y foto por color), pagos, usuarios y servicios.

Se instala como **APK** (perfil `preview` de EAS) y, más adelante, por Google Play Store. No tiene base de datos, reglas de negocio ni modo sin conexión:
usa los mismos endpoints de la API REST del repositorio `Backend` que el `Frontend`.

Tecnologías: React Native + Expo (Expo Router) + TypeScript, Axios, `expo-secure-store` para la sesión,
colores desde `src/theme/marca.ts`.

## Requisitos

- Node.js 20 o superior y npm.
- Expo Go en un celular Android o un emulador Android.
- La API del `Backend` corriendo y accesible desde el celular
  (`python manage.py runserver 0.0.0.0:8000`).

## Variable de entorno

Crear el archivo `.env.local` en la raíz del repositorio (no se versiona):

```
EXPO_PUBLIC_API_URL=http://192.168.1.10:8000/api/v1
```

En un celular real se usa la IP de la computadora en la red local, nunca `localhost`.
Las variables `EXPO_PUBLIC_*` quedan dentro de la app: nunca se ponen secretos en ellas.

## Instalar y correr

```bash
npm install
npx expo start     # abrir en Expo Go o en un emulador Android
```

## Probar y verificar

```bash
npm run lint
npm run test       # Jest (jest-expo) + React Native Testing Library
npx expo-doctor
```

## Generar e instalar la APK

La APK se compila en la nube de Expo (EAS Build); en la PC no hace falta Android Studio.
El perfil `preview` de `eas.json` genera un `.apk` que apunta a la API de producción
(`https://fran-costuras-api.vercel.app/api/v1`, URL pública, no es un secreto).

1. Iniciar sesión en Expo (lo hace la persona dueña de la cuenta):
   ```bash
   npx eas-cli login
   ```
2. Compilar la APK:
   ```bash
   npm run apk        # = npx eas-cli build -p android --profile preview
   ```
   La primera vez EAS pregunta si crea el proyecto en la cuenta y si genera la clave de firma:
   responder que sí. La clave queda guardada en EAS, nunca en el repositorio.
3. Al terminar (unos 10–20 minutos), EAS muestra un enlace y un código QR. Abrirlo en el
   celular Android, descargar el `.apk` e instalarlo (Android pedirá permitir
   «instalar apps de origen desconocido» para el navegador la primera vez).
4. Para actualizar, repetir el paso 2 e instalar la nueva APK encima: se conservan los datos de sesión.

El perfil `production` genera el AAB para Google Play (`eas build -p android --profile production`
y `eas submit`), solo cuando el humano lo pide.

Reglas de trabajo y del proyecto: ver `AGENTS.md`.

## Ampliación de alcance

El proyecto también contempla la ampliación aprobada por la cliente en `DERCAS_Fran-Costuras_v1.5-ampliacion.docx` y `.pdf` (§14). La captura de consumos por recepción/administración y la confirmación de «En proceso» por administradora/costurera asignada están implementadas y verificadas en Backend, Frontend, AdminWeb y AppMovil como primera entrega de la Fase A. El resto se entrega por fases según `docs/plan/AMPLIACION-DERCAS-1.5.md`; las decisiones de negocio pendientes siguen bloqueando las funciones dependientes. El DERCAS describe el alcance, no certifica las funciones pendientes.
