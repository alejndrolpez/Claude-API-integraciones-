# Cobertura en ruta

Web privada para saber qué conexión móvil hay donde aparco el coche y guardar mis mediciones.
Uso personal. Coste 0 €. Sin servidor propio: todo vive en el navegador.

- `docs/FASE0_viabilidad.md` — estudio de fuentes de datos y decisiones.
- `web/` — la página (esto es lo único que se publica).
- `pruebas/` — pruebas unitarias y de extremo a extremo.

## Fase 1 (MVP) — qué hace

| Función | Estado |
|---|---|
| Mapa (OpenStreetMap) en modo oscuro, botones grandes | ✅ |
| Mi ubicación por GPS, fijarla tocando el mapa o buscando una población | ✅ |
| «¿Qué hay donde estoy?»: test de 60 s con descarga, subida, latencia, latencia con carga, jitter y estabilidad | ✅ |
| Gráfica de la descarga segundo a segundo, peor momento (percentil 10) | ✅ |
| Aviso de calidad SD / HD / 4K y consumo por hora | ✅ (adelantado de la Fase 4) |
| Guardar mediciones con nota, operador, dispositivo y favorito; verlas en el mapa por colores | ✅ |
| Navegar al sitio con Google Maps o Waze | ✅ |
| Exportar CSV, copia de seguridad y restaurar | ✅ |
| Tope de datos por test (por defecto 1000 MB: 80 % descarga, 20 % subida) | ✅ |
| «Búscame sitio» (ranking) | Fase 3 |

### Cómo se calcula

- **Descarga**: 3 conexiones en paralelo a `speed.cloudflare.com`; se descartan los 3 primeros segundos de arranque y se da la mediana por segundo.
- **Estabilidad (0-100)**: compara el peor momento (percentil 10) con la mediana, y penaliza fallos, segundos sin datos y la subida de latencia con la línea cargada (lo que más corta el streaming).
- **Veredicto de streaming**: «Fluido» si incluso el peor momento supera el umbral con un 20 % de margen; «Justo» si solo lo supera la mediana. Umbrales orientativos de Netflix: SD 3, HD 5 y 4K 15 Mbps.
- **Puntuación de conexión (0-100)**: velocidad 60 %, estabilidad 25 %, latencia 15 %. Será el 40 % de la nota de cada sitio en la Fase 3.
- **Confianza** de una medición: alta si tiene ≤ 30 días, media si ≤ 180 días y baja si es más antigua (en el mapa sale más transparente).

## Publicarla en Cloudflare Pages, solo para mí

Ya tienes cuenta de Cloudflare Pages, así que son dos pasos.

### 1. Subir la web

Opción rápida, sin conectar GitHub:
1. Cloudflare → *Workers & Pages* → *Create* → *Pages* → *Upload assets*.
2. Nombre del proyecto, por ejemplo `cobertura-ruta` (la dirección será `https://cobertura-ruta.pages.dev`).
3. Arrastra **el contenido de la carpeta `web/`** (`index.html`, `app.js`, `metricas.js`, `test-conexion.js`, `estilos.css`, `_headers` y `robots.txt`) → *Deploy*.

Para actualizar en el futuro: *Create new deployment* y vuelves a arrastrar la carpeta.

Opción automática: conecta este repositorio, sin comando de compilación y con *Build output directory* `camper-cobertura/web`. Cada `git push` publica solo.

### 2. Hacerla privada (Cloudflare Access, gratis hasta 50 usuarios)

1. Cloudflare → *Zero Trust* (la primera vez pide elegir el plan **Free** y un nombre de equipo).
2. *Access* → *Applications* → *Add an application* → *Self-hosted*.
3. Dominio: `cobertura-ruta.pages.dev`. Añade también `*.cobertura-ruta.pages.dev` para que las versiones de prueba queden protegidas.
4. Política: *Action* **Allow**, *Include* → *Emails* → tu correo.
5. Método de acceso: *One-time PIN* (viene activado). Te llega un código por correo al entrar.
6. Abre la dirección en una ventana privada: debe pedir el correo antes de enseñar nada.

> El nombre de las opciones puede variar un poco en el panel de Cloudflare: si algo no cuadra, dime qué ves.

### 3. En el iPhone

1. Abre la dirección en **Safari** → Compartir → **Añadir a pantalla de inicio**. Se abre como una app, a pantalla completa.
2. La primera vez, permite la ubicación. Si la denegaste: *Ajustes › Privacidad y seguridad › Localización › Sitios web de Safari* → «Al usarse».
3. Las mediciones se guardan en ese navegador. Safari puede borrar los datos de webs que no visitas en semanas: haz **Copia de seguridad** de vez en cuando (se guarda en *Archivos*).

### Qué medir y desde dónde

- **Desde la tablet conectada al punto de acceso del iPhone**: mide toda la cadena, que es lo que importa para ver la película. Recomendado.
- **Desde el iPhone**: mide solo la red móvil.
- Indica el dispositivo al guardar: así sabremos si el punto de acceso pierde velocidad.

## Probar en el PC (sin publicar)

Necesitas Node.js 18 o superior.

```bash
cd camper-cobertura
```

```bash
node --test pruebas/*.test.mjs
```

Para abrir la web en el PC (el GPS del navegador funciona en `localhost`):

```bash
npx --yes serve web
```

Prueba de extremo a extremo (hace un test real de 15 s; necesita Playwright con Chromium):

```bash
node pruebas/e2e.mjs
```

## Criterios de aceptación de la Fase 1

Caso de prueba: Moraleja de Enmedio.

1. Al abrir la web en el iPhone y permitir la ubicación, el punto azul aparece donde estoy, con su precisión en metros.
2. Sin GPS, puedo fijar el punto tocando el mapa o buscando «Moraleja de Enmedio».
3. «¿Qué hay donde estoy?» termina en unos 60 s y muestra descarga, subida, latencia, jitter, estabilidad, datos gastados y el veredicto SD/HD/4K.
4. El test no gasta más del tope configurado (más el último bloque en curso).
5. Al guardar, la medición aparece en la lista y en el mapa con su color, y sigue ahí al cerrar y volver a abrir.
6. Los botones Google Maps y Waze abren la navegación hasta ese punto.
7. El CSV se abre en Excel con tildes y columnas correctas; la copia de seguridad se puede restaurar.
8. Con Access activado, una ventana privada pide el correo antes de mostrar la web.

Probado de forma automática en Chromium con tamaño de iPhone 16 Pro: los puntos 1, 3, 4, 5 y 7 (CSV), con un test real contra Cloudflare. Los puntos 2, 6 y 8 y Safari en el iPhone real los tienes que comprobar tú.

## Privacidad

- Ubicación, mediciones y ajustes: solo en el navegador (localStorage). No hay servidor propio.
- Servicios de terceros imprescindibles: teselas de OpenStreetMap (ven la zona del mapa), Nominatim (solo al buscar) y Cloudflare (ven tu IP durante el test). Cloudflare puede guardar resultados agregados de sus tests.
- `_headers` impide que la página cargue o envíe nada a otros sitios y pide a los buscadores que no la indexen.

## Licencias de los datos

Mapa © colaboradores de OpenStreetMap (ODbL). Test con speed.cloudflare.com.
