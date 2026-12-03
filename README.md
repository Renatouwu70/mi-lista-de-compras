# Mi Lista de Compras

Aplicación web moderna, limpia y fácil de usar para organizar compras del supermercado en familia, registrar cantidades y precios, marcar productos comprados y calcular el total estimado en tiempo real.

## Funcionalidades principales

- **Autenticación con Firebase**: Registro e inicio de sesión con correo electrónico y contraseña (y soporte opcional con Google), manteniendo las listas de cada usuario completamente privadas.
- **Gestión de múltiples listas**: Crea listas personalizadas con nombre, fecha de compra y notas opcionales.
- **Control detallado de productos**: Agrega, edita y elimina productos con cantidad, precio unitario y categoría.
- **Cálculo automático**: Subtotales por producto y total estimado de toda la lista actualizados al instante.
- **Seguimiento de progreso**: Marca los productos comprados, filtra entre *Todos*, *Pendientes* y *Comprados*, y visualiza la barra de progreso.
- **Persistencia en Cloud Firestore**: Sincronización en tiempo real entre sesiones y dispositivos mediante lotes atómicos y reglas de seguridad endurecidas.
- **Desglose de gastos por categoría**: Gráfico interactivo de barras o circular dentro de cada lista.
- **Selector de moneda (HNL / USD)**: Muestra montos en Lempiras hondureños (`L`) por defecto y convierte a Dólares (`$`) usando tasa de cambio en línea.
- **Analizador de ofertas en Honduras**: Consulta precios y descuentos verificados en supermercados hondureños (La Colonia, Paiz, Walmart Honduras) con filtro por ciudad y comparación de listas mediante funciones serverless compatibles con Netlify (`/api/offers/*`).

---

## Requisitos previos

- **Node.js 20+** y **npm**
- Una cuenta en **Firebase** ([console.firebase.google.com](https://console.firebase.google.com/))
- Opcional para despliegue: cuenta en **GitHub** y **Netlify**

---

## 1. Instalación en local

1. Clona el repositorio e instala las dependencias:

   ```bash
   git clone <URL_DE_TU_REPOSITORIO>
   cd mi-lista-de-compras
   npm install
   ```

2. Crea tu archivo `.env` tomando como base `.env.example`:

   ```bash
   cp .env.example .env
   ```

3. Completa las variables `VITE_FIREBASE_*` en `.env` con las credenciales de tu app web de Firebase.

4. Inicia el servidor de desarrollo:

   ```bash
   npm run dev
   ```

---

## 2. Configuración de Firebase

1. Entra a [Firebase Console](https://console.firebase.google.com/) y crea o selecciona tu proyecto.
2. En **Authentication → Sign-in method**, habilita el proveedor **Correo electrónico/Contraseña** (y opcionalmente **Google**).
3. En **Firestore Database**, crea la base de datos en modo producción.
4. Despliega o copia el contenido del archivo `firestore.rules` incluido en este repositorio en la pestaña **Reglas** de Firestore para garantizar que cada usuario acceda únicamente a sus propias listas y productos.
5. En **Configuración del proyecto → Tus apps**, registra una aplicación **Web** y copia los valores (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`) hacia tus variables de entorno `VITE_FIREBASE_*`.

> Nota sobre dominios autorizados: cuando publiques en Netlify, agrega tu dominio `*.netlify.app` en **Authentication → Settings → Authorized domains** en Firebase Console.

---

## 3. Subir a GitHub

1. Inicializa Git (si aún no está inicializado) y verifica que `.env` esté ignorado por `.gitignore`:

   ```bash
   git init
   git add .
   git commit -m "Versión inicial de Mi Lista de Compras"
   ```

2. Conecta tu repositorio remoto y sube los cambios:

   ```bash
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/mi-lista-de-compras.git
   git push -u origin main
   ```

---

## 4. Publicar en Netlify

El proyecto incluye `netlify.toml` y `public/_redirects` listos para aplicaciones SPA de React + Vite:

1. Inicia sesión en [Netlify](https://app.netlify.com/) y selecciona **Add new site → Import an existing project**.
2. Conecta tu repositorio de GitHub.
3. Verifica la configuración de compilación (Netlify la detectará automáticamente desde `netlify.toml`):
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
4. En **Site configuration → Environment variables**, agrega las variables de `.env.example`:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_DATABASE_ID` *(opcional; usar `(default)` si utilizas la base estándar)*
5. Haz clic en **Deploy site**.

---

## Scripts disponibles

- `npm run dev`: Inicia el servidor de desarrollo en el puerto 3000.
- `npm run build`: Compila la versión de producción en la carpeta `dist/`.
- `npm run preview`: Previsualiza la compilación de producción localmente.
- `npm run lint`: Verifica tipos de TypeScript (`tsc --noEmit`).
