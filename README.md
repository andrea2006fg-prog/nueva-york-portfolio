# Nueva York — Portfolio inmersivo

Un vuelo continuo sobre Manhattan, controlado por el scroll, del amanecer en el Distrito Financiero a la noche en Times Square.

## Arrancar

```bash
npm install
npm run dev      # desarrollo
npm run build    # genera dist/
```

## Modo fotográfico (Google Photorealistic 3D Tiles)

Con una clave de Google la ciudad pasa a ser el modelo 3D fotográfico de Google (el de
Google Earth), re-iluminado con el sol y el cielo de cada hora. Sin clave, o si Google la
rechaza, la web usa sola la ciudad dibujada. `?classic` en la URL fuerza la ciudad dibujada.

La clave se lee de la variable `VITE_GOOGLE_MAPS_KEY` **al compilar** (`npm run build`):
Vite la incrusta en el JavaScript. Por eso, si la añades o la cambias en Vercel/Netlify,
hay que volver a desplegar.

### Opción gratuita sin tarjeta: Cesium ion
Cesium ion sirve las mismas teselas fotográficas de Google con una cuenta gratuita
(plan Community; revisa sus condiciones de uso).
1. Crea cuenta en ion.cesium.com.
2. *Asset Depot* → busca "Google Photorealistic 3D Tiles" → *Add to my assets*.
3. *Access Tokens* → *Create token*: marca el recurso de Google y, en *Allowed URLs*,
   pon `https://nueva-york-portfolio.vercel.app`.
4. En Vercel añade la variable `VITE_CESIUM_ION_TOKEN` con ese token y vuelve a desplegar.

### 1. Crear y proteger la clave (Google Cloud)
1. console.cloud.google.com → crea un proyecto y activa la facturación.
2. *APIs y servicios → Biblioteca* → activa **Map Tiles API**.
3. *APIs y servicios → Credenciales → Crear credenciales → Clave de API*.
4. Edita la clave:
   - *Restricciones de aplicaciones → Sitios web*: `https://tu-dominio.com/*`,
     `https://*.vercel.app/*` o `https://*.netlify.app/*` (y `http://localhost:5173/*` para probar).
   - *Restricciones de API*: solo **Map Tiles API**.
5. Opcional: pon un presupuesto con alertas en *Facturación* y una cuota diaria en la API.

### 2a. Vercel
1. Sube el proyecto a un repositorio de GitHub (sin `.env`, ya está en `.gitignore`).
2. vercel.com → *Add New → Project* → importa el repositorio (detecta Vite; `vercel.json` ya fija build y carpeta `dist`).
3. Antes de desplegar, en *Environment Variables*: nombre `VITE_GOOGLE_MAPS_KEY`, valor tu clave,
   entornos *Production* y *Preview*. → *Deploy*.
4. Si la añades después: *Settings → Environment Variables*, y luego *Deployments → ⋯ → Redeploy*.

### 2b. Netlify
1. app.netlify.com → *Add new site → Import an existing project* → tu repositorio
   (`netlify.toml` ya fija `npm run build` y `dist`).
2. *Site configuration → Environment variables → Add a variable*: `VITE_GOOGLE_MAPS_KEY` = tu clave.
3. *Deploys → Trigger deploy → Deploy site* (necesario cada vez que cambies la variable).

### 3. Probar en tu ordenador
`cp .env.example .env`, pega la clave en `VITE_GOOGLE_MAPS_KEY=`, y `npm install && npm run dev`.

### Comprobar que funciona
Al cargar, el texto pone "Descargando Manhattan fotográfica…" y abajo en el centro aparece la
atribución de Google. Si ves la ciudad dibujada, abre la consola del navegador: el aviso
"Google 3D Tiles no disponible" trae el motivo (400 = clave no válida, 403 = API no activada o
dominio no autorizado en la restricción, 429 = cuota).

Google exige mostrar su atribución (ya está en la página; revisa también su política sobre el logo).
Las páginas de Claude no permiten este modo: hay que alojar la web fuera.

## Datos

La ciudad se construye con datos reales de [Overture Maps](https://overturemaps.org) (licencia ODbL/CDLA): unos 150.000 edificios con su altura, agua, parques y calles.
`tools/build_data.py` los convierte en `public/data/*.bin` (ya generados). Para regenerarlos hacen falta los parquet de Overture del área.

## Dónde tocar

- `src/data.js` — textos, barrios y **proyectos** (los actuales son de ejemplo). Cada proyecto tiene un `anchor` [x, z] o [x, y, z] en la ciudad.
- `src/timeline.js` — ruta de cámara (`CAM_KEYS`), hora del día por tramo (`HOUR_KEYS`) y paletas de luz por hora (`PRESETS`).
- `src/city.js` — generación procedural de la ciudad, hitos (One WTC, Empire State, Chrysler, Hudson Yards), High Line, puentes, pantallas de Times Square y tráfico.
- `src/materials.js` — shaders: ventanas procedurales, cielo, agua, pantallas y luces de coches.
- `src/ui.js` — capítulos, minimapa, pegatinas y fichas.

## Atajos

- Scroll, flechas, espacio: avanzar o retroceder en el recorrido.
- Teclas 1–5: saltar a un barrio.
- `?p=0.5` en la URL: entrar directamente en un punto del recorrido.
