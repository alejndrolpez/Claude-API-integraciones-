# Camper Cobertura — Fase 0: preguntas y viabilidad de fuentes

Fecha del estudio: 7-dic-2026. Caso de prueba: Moraleja de Enmedio (Madrid), radio 20 km.

> Leyenda de verificación: ✅ comprobado accediendo al recurso · 📄 comprobado en documentación oficial ·
> ⚠️ información contradictoria o no oficial · ❌ no utilizable de forma automatizada.

---

## 1. Preguntas imprescindibles (bloquean decisiones de arquitectura)

1. **Móvil**: ¿Android o iPhone? Modelo exacto y versión del sistema.
   *Decide si podemos leer RSRP/RSRQ/SINR/banda (solo Android) o solo hacer test de velocidad (iPhone).*
2. **Operador y marca** (p. ej. Lowi, Simyo, O2, Digi…) y si la tarifa tiene **datos ilimitados** o un tope de GB.
   *Decide la red física a priorizar y cuántos MB puede gastar un test de 60 s.*
3. **Tablet**: modelo y si es Android o iPad. ¿Quieres la app también en la tablet o solo en el móvil?
4. **Furgoneta**: altura total (con antenas/placas), largo y MMA.
   *Sirve para filtrar `maxheight`/`maxweight` de OSM y para el perfil de rutas.*
5. **Uso**: ¿solo aparcar unas horas a ver películas o también pernoctar? Distancia máxima que estás dispuesto a conducir.
6. **Herramientas**: ¿tienes un PC (Windows/Mac/Linux) donde instalar Android Studio o Node.js? ¿Te vale instalar un APK fuera de Google Play?
7. **Claves gratuitas**: ¿aceptas crear tú cuentas gratuitas en OpenCelliD y openrouteservice? (las claves serán tuyas y vivirán solo en tu dispositivo).
8. ¿Usas o piensas usar **router 4G/5G con antena exterior** en la furgo? Cambia mucho la estrategia (el router mide mejor que el móvil).

---

## 2. Estudio de viabilidad de las fuentes

| Fuente | Acceso real | Formato | Licencia | Fecha del dato | Límites | Veredicto |
|---|---|---|---|---|---|---|
| Mapa de Servicios de Banda Ancha Móvil (Ministerio) | Visor web ArcGIS 4G y 5G, cuadrícula 50×50 m 📄 | Visor interactivo; descargas oficiales solo de **porcentajes por municipio** (Informe de Cobertura) 📄 | Reutilización de información pública; **uso programático del servicio ArcGIS no documentado** | Informe 2025 publicado may-2026 📄 | — | ⚠️ **Parcial**: no consumimos el servicio interno del visor sin permiso. Usaremos el % por municipio y un botón “Abrir mapa oficial aquí”. Se puede pedir el dataset en datos.gob.es. |
| Infoantenas (geoportal.minetur.gob.es/VCTEL) | Visor web ✅ (HTTP 200) | Solo visor; **sin API ni descarga** 📄 (solicitud en datos.gob.es sin publicar; el Ministerio alega secreto comercial y seguridad) | No hay condiciones de reutilización masiva | Actualización continua | — | ❌ **No automatizable**. Scraping descartado. Alternativa: OpenCelliD + enlace manual al visor. |
| OpenCelliD | Web ✅, API con clave gratuita 📄 | API JSON/CSV; descarga de base por país (CSV.gz) | **CC BY-SA 4.0** (atribución) | Continua, crowdsourcing | **1.000 créditos/día por usuario** 📄 (cifras antiguas de 5.000 están desfasadas); cada fichero de descarga 2 veces/día | ✅ **Usable**. Ojo: la posición es la **media de mediciones**, no la antena real (error de cientos de metros) y **no incluye orientación (azimut)**. |
| Ookla Open Data | ✅ bucket S3 público, sin cuenta | Parquet / Shapefile, teselas zoom 16 (~470 m a 40° N) | **CC BY-NC-SA 4.0** (uso personal no comercial OK, atribución) | **Último: 2026-T3** (fichero de 190 MB, publicado 9-oct-2026) ✅ | Ninguno (descarga trimestral) | ✅ **Usable**, preprocesado en PC → recorte de Madrid. **Limitación clave: no distingue operador** (mezcla todos). Campos: descarga, subida, latencia, nº tests, nº dispositivos. |
| OpenStreetMap / Overpass | ✅ (instancia alternativa respondió 200; la principal bloqueada desde mi entorno de pruebas, no por política) | JSON | **ODbL** (atribución “© OpenStreetMap contributors”) | Tiempo casi real | Instancia principal: ≤10.000 consultas/día y ≤1 GB/día, **sumando a todos los usuarios de la app**; identificar la app con User-Agent 📄 | ✅ **Usable**. Uso personal = pocas consultas/día. Para modo offline: extracto Geofabrik de Madrid. |
| openrouteservice | API con clave gratuita 📄 | JSON / GeoJSON | Servicio gratuito; datos OSM (ODbL) | — | Plan Standard: Directions 2.000/día (40/min), Matrix 500/día (40/min) 📄 (otras cifras de terceros no coinciden ⚠️) | ✅ **Principal**. Perfil `driving-hgv` permite altura/peso → ideal para furgo alta. 1 llamada Matrix calcula el tiempo a los ~25 candidatos. |
| OSRM (servidor demo FOSSGIS) | Sin clave | JSON | Datos ODbL | — | “Best effort”, no producción, uso ligero no comercial, User-Agent obligatorio 📄 | ✅ **Solo respaldo** si ORS falla. |
| TomTom Traffic | Clave gratuita | JSON / teselas | Términos TomTom | Tiempo real | ⚠️ Dos páginas oficiales dan cifras distintas (2.500/día vs cuotas mensuales) | ⏸️ **Fuera del MVP**. Tranquilidad = tipo de vía OSM + distancia a autovías. Se reevalúa en Fase 4. |

### Fuentes adicionales que propongo (no pedidas, necesarias)

| Fuente | Para qué | Estado |
|---|---|---|
| **MDT del IGN/CNIG** (modelo digital del terreno) | Relieve: línea de visión candidato ↔ celda | Propuesta. Licencia del IGN declarada compatible CC BY 4.0; se verifica en Fase 2. |
| **Cloudflare speedtest** (librería MIT, servidores speed.cloudflare.com) | Test de descarga/subida/latencia/jitter | Viable. **Privacidad**: Cloudflare recoge el resultado de forma agregada → se avisará en la app. |
| M-Lab ndt7 | Alternativa de test | **Desaconsejado**: publica la IP del cliente en datos abiertos CC0. |
| Teselas base OSM (tile.openstreetmap.org) | Mapa base | Solo online. Su política **prohíbe descarga masiva** → para offline usaremos un fichero PMTiles de la zona (Fase 4). |
| DGT Instrucción autocaravanas **PROT 2026/04** (mar-2026, sustituye a la 2023/14) | Avisos legales aparcar vs acampar | Texto de ayuda en la app + aviso de ordenanzas municipales. |

### Marcas y red física (a confirmar en Fase 2)

- **Movistar**: Movistar, O2, Tuenti.
- **MasOrange**: Orange, Yoigo, MásMóvil, Jazztel, Simyo, Pepephone, Lebara, Euskaltel, Virgin…
- **Vodafone**: Vodafone, Lowi, Finetwork…
- **Digi**: red propia en parte del territorio + itinerancia nacional en Movistar.

---

## 3. Consecuencias para el diseño

1. **Ningún dato abierto da cobertura real por operador y por punto.** Ookla mide calidad real pero mezcla operadores; el Ministerio tiene cobertura por operador pero no es reutilizable en bruto; OpenCelliD tiene celdas por operador pero con posición aproximada.
   → **Tus propias mediciones son la fuente principal** (como pediste), y la app debe animarte a medir.
2. **La puntuación de conexión (40 %)** se calcula así: medición propia reciente > tesela Ookla con muchos tests > estimación por celdas OpenCelliD + relieve.
3. **Confianza**:
   - **Alta**: medición propia < 30 días a menos de 300 m.
   - **Media**: tesela Ookla del último año con ≥ 10 tests, o medición propia antigua.
   - **Baja**: solo celdas OpenCelliD / % municipal del Ministerio.
4. **Orientación de antena**: no existe fuente abierta con azimut. Se aproxima con relieve (MDT) y, con el tiempo, con tus mediciones RSRP (Android).
5. **Test de 60 s y datos móviles**: en 5G un test sin límite puede gastar 300–800 MB. El test tendrá **tope de MB configurable** (por defecto 150 MB) y mostrará el gasto.

---

## 4. Arquitectura propuesta (pendiente de tu móvil)

**Recomendación: núcleo web (PWA) + envoltorio Capacitor para Android con plugin nativo Kotlin.**

- **Una sola base de código** TypeScript: mapa MapLibre GL, ranking, test, almacenamiento local (IndexedDB/SQLite).
- **Android (APK propio, gratis)**: plugin Kotlin con `TelephonyManager.getAllCellInfo()` → RSRP, RSRQ, RSSNR (LTE), SS-RSRP/SS-SINR (5G SA), bandas (`CellIdentityLte.getBands()`, Android 11+), PCI, EARFCN y `TelephonyDisplayInfo` para detectar 5G NSA. Requiere permiso de ubicación precisa.
- **iPhone**: Apple no ofrece API pública de señal → solo test de velocidad. Se usa como **PWA** desde Safari (añadir a pantalla de inicio), sin pagar la cuenta de desarrollador (99 €/año).
- **Preprocesado de datos (en tu PC, script Python)**: recorte de Ookla y OpenCelliD de la Comunidad de Madrid → ficheros pequeños que la app lleva dentro.
- **Sin servidor propio**: coste 0 €. Ubicación y mediciones solo en el dispositivo. Salen a terceros únicamente: consulta Overpass (zona, sin identificarte), cálculo de rutas ORS (coordenadas origen/destino), test Cloudflare.
- **Claves API**: se introducen en *Ajustes* y se guardan cifradas en el dispositivo; nunca en el código ni en git.
- Interfaz en español, **modo oscuro** por defecto y botones grandes.

Alternativa si prefieres máxima precisión en Android y nada de iPhone: app 100 % nativa Kotlin + MapLibre Android (más código, mismo resultado funcional).

---

## 5. Plan y criterios de aceptación de la Fase 0

- [ ] Respondes a las 8 preguntas.
- [ ] Das el visto bueno a las fuentes (y a descartar Infoantenas y TomTom en el MVP).
- [ ] Eliges arquitectura: **híbrida (recomendada)** o nativa.

Tras tu visto bueno empiezo la **Fase 1 (MVP)**: mapa, mi ubicación, test de conexión 60 s y registro de mediciones.

## Referencias

- Mapas de servicios de banda ancha: https://digital.gob.es/telecomunicaciones-infraestructuras-digitales/areas-interes/banda-ancha/informacion-cobertura/mapas-servicios-banda-ancha
- Solicitud de datos de antenas en datos.gob.es: https://datos.gob.es/es/peticiones-datos/base-de-datos-api-de-la-ubicacion-antenas-gsm
- OpenCelliD, acceso y límites: https://wiki.opencellid.org/docs/getting-started/access-and-limits
- Ookla Open Data (AWS): https://registry.opendata.aws/speedtest-global-performance/
- Overpass API: https://wiki.openstreetmap.org/wiki/Overpass_API
- openrouteservice planes: https://openrouteservice.org/plans/ · restricciones: https://openrouteservice.org/restrictions/
- OSRM política de uso: https://github.com/Project-OSRM/osrm-backend/wiki/API%20Usage%20Policy
- TomTom precios: https://developer.tomtom.com/pricing
- Cloudflare speedtest: https://github.com/cloudflare/speedtest
- M-Lab privacidad: https://www.measurementlab.net/privacy
- DGT, instrucción autocaravanas 2026: https://www.dgt.es/comunicacion/notas-de-prensa/20260316-trafico-actualiza-instruccion-autocaravanas/

---

## 6. Revisión (7-dic-2026): web privada en lugar de app

Petición: nada de app ni tiendas; una web de uso privado, o algo dentro de Claude.

### ¿Dentro de Claude (artifact)? — No sirve para el núcleo
Las páginas que Claude aloja (artifacts) son privadas por defecto, pero se ejecutan en un marco aislado que:
- **bloquea la ubicación GPS** del navegador;
- **bloquea cualquier conexión a otros servidores** (no hay test de velocidad, ni Overpass, ni rutas);
- **bloquea imágenes remotas** (no se cargan teselas de mapa).
Por tanto "¿Qué hay donde estoy?" y "Búscame sitio" no pueden funcionar ahí.

### Propuesta: una sola página web estática, privada y gratis
- **Un único `index.html`** (HTML + JavaScript, sin compilar, sin servidor propio): mapa Leaflet + OSM, GPS del navegador, test de velocidad con Cloudflare, Overpass y openrouteservice llamados desde el propio navegador, mediciones guardadas en el navegador (IndexedDB) con exportar/importar a fichero.
- **Alojamiento privado gratis**: Cloudflare Pages + **Cloudflare Access** (plan gratuito hasta 50 usuarios), que pide un código enviado a **tu correo** antes de enseñar la página. Nadie más puede abrirla.
- *Descartado*: GitHub Pages gratis (la web sería pública; la privada requiere plan de pago).
- **Limitación de cualquier web**: el navegador no puede leer RSRP/RSRQ/SINR/banda ni en Android ni en iPhone. Solo test de velocidad, latencia, jitter y estabilidad. La pregunta del modelo de móvil deja de ser bloqueante.
- Los datos pesados (Ookla, OpenCelliD) se preprocesan una vez y se sirven como ficheros JSON pequeños junto a la página.
