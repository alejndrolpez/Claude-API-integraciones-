# wa-recordatorios (prototipo)

Lee tus chats de WhatsApp **en solo lectura**, usa la API de Claude para detectar compromisos con fecha ("te paso el informe el lunes") y te **propone** recordatorios. Solo se crean en Google Calendar si dices que sí, uno a uno.

> ⚠️ **Aviso importante.** Usa Baileys, un puente **no oficial** que se vincula como si fuera WhatsApp Web. Esto incumple las condiciones de WhatsApp y **pueden bloquearte el número**. Para reducir el riesgo el programa no está siempre conectado: se conecta un rato, lee y se desconecta. Aun así, úsalo bajo tu responsabilidad.

**Privacidad.** Mensajes, sesión y tokens se guardan solo en tu ordenador, en `~/.wa-recordatorios/` (fuera del repo). El texto de los chats de tu **lista blanca** sí se envía a la API de Anthropic para analizarlo. Los demás chats no salen de tu equipo.

**Qué no hace nunca:** enviar mensajes, marcar como leído ni cambiar tu estado. Un test comprueba que el código no usa esas funciones.

## Requisitos

- Node.js 22.13 o superior (usa el SQLite que trae Node, sin compilar nada).
- Una clave de la API de Claude.
- Credenciales OAuth de Google de tipo "App de escritorio".

## Puesta en marcha (Windows PowerShell)

```powershell
cd whatsapp-recordatorios
npm install
$env:ANTHROPIC_API_KEY = "tu-clave"   # solo para esta ventana; no la guardes en el repo
```

1. **Vincular WhatsApp:** `npm start -- vincular` y escanea el QR (WhatsApp > Dispositivos vinculados > Vincular un dispositivo).
2. **Leer:** `npm start -- leer` guarda los mensajes recientes en local.
3. **Elegir chats:** `npm start -- chats` lista los chats con su JID. Copia los que quieras vigilar (JID o nombre) en `~/.wa-recordatorios/config.json`:
   ```json
   { "chats": ["34600000000@s.whatsapp.net", "Familia"], "segundosPasada": 60 }
   ```
4. **Google Calendar:** en [Google Cloud Console](https://console.cloud.google.com/) crea un proyecto, activa la *Google Calendar API*, crea un *ID de cliente OAuth* de tipo **App de escritorio** y descarga el JSON a `~/.wa-recordatorios/google-credentials.json`. La primera vez que revises te dará un enlace para autorizar.
5. **Uso diario:** `npm start -- todo` (lee, extrae y te pregunta). Para probar sin tocar el calendario: `npm start -- todo --dry-run`.

## Comandos

| Comando | Qué hace |
|---|---|
| `vincular` | Muestra el QR la primera vez |
| `leer` | Conecta un máximo de `segundosPasada` s, guarda mensajes nuevos y se desconecta |
| `chats` | Lista chats vistos para la lista blanca |
| `extraer` | Envía mensajes nuevos de la lista blanca a Claude y guarda propuestas |
| `revisar` | Pregunta por cada propuesta: `s` crea el evento, `n` la descarta, Enter la deja pendiente |
| `todo` | `leer` + `extraer` + `revisar` |

**Modo automático:** `npm start -- todo --auto` (o `"autoCrear": true` en `config.json`) crea todas las propuestas sin preguntar. Antes de crear, busca en tu calendario un evento con el mismo título esos días para no duplicarlo.

Variables opcionales: `CLAUDE_MODEL` (por defecto `claude-opus-5-5`), `TZ_RECORDATORIOS` (por defecto `Europe/Madrid`), `WA_RECORDATORIOS_DIR` (carpeta de datos).

## Limitaciones conocidas

- Solo se analizan mensajes nuevos desde la última extracción: si añades un chat a la lista blanca más tarde, sus mensajes antiguos no se analizan.
- WhatsApp solo envía un historial reciente al vincular; no es un volcado completo.
- Como cualquier dispositivo vinculado, Baileys confirma la *entrega* de mensajes (doble check gris), pero no los marca como leídos.

## Tests

```powershell
npm test
```

No usan WhatsApp, Google ni la API reales.
