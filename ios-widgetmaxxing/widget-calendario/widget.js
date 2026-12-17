// Panel de salidas: tus próximos eventos de Google Calendar, en violeta, crema y amarillo.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));

// Paleta de la Z800 (morado) y del BMW (amarillo Schroth), con su gemelo claro.
const { ground, well, ink, gray, accent, t, second, hero, tile, round, root: base } = system({
  ground: { light: "#F0E9DC", dark: "#0E0720" }, well: { light: "#E3D9C6", dark: "#1C1040" },
  ink: { light: "#260381", dark: "#F0E9DC" }, gray: { light: "#260381B3", dark: "#F0E9DCB3" },
  accent: { light: "#5D1BC3", dark: "#F0E23C" } });
const EVERY = 30, LATE = (EVERY - 1) * 60000, TEN = 600000, HOUR = 3600000, LEFT = { maxWidth: "infinity", frameAlign: "leading" }, P = { privacy: true };
const EVENT = /^https:\/\/www\.google\.com\/calendar\/event\?/, safe = u => (EVENT.test(u) && !/[\\\s]/.test(u) ? String(u) : "");

// Sin eventos Google deja la lista fuera. Otra forma es un fallo. Los cancelados, rechazados y los que no son eventos normales no cuentan.
const rowsOf = ({ data: d }) => { if (d && d.timeZone && d.events === undefined && !d.nextPageToken) return [];
  if (!d || !Array.isArray(d.events)) throw new Error("list_events gave another shape");
  return d.events.filter(e => e && e.status !== "cancelled" && /^default$/i.test(e.eventType || "default") && !e.attendees?.some?.(p => p?.self && p.responseStatus === "declined"))
    .map(e => { const all = !e.start?.dateTime;
      return { title: String(e.summary || "Sin título").slice(0, 90), all, open: safe(e.htmlLink),
        a: Date.parse(all ? e.start?.date + "T00:00:00" : e.start.dateTime), b: Date.parse(all ? e.end?.date + "T00:00:00" : e.end?.dateTime) }; })
    .filter(e => e.b > e.a).sort((x, y) => x.a - y.a || y.all - x.all); };
// El que está en curso se queda. El siguiente ocupa su sitio 10 min antes, salvo en los primeros 10 min del que va. Solo cuentan los que tienen hora.
const pick = (list, now) => { const timed = list.filter(e => !e.all), on = timed.findLast(e => e.a <= now && e.b > now), next = timed.find(e => e.a > now);
  return on && !(next && next.a - now <= TEN && now - on.a >= TEN) ? on : next; };
const fmt = ctx => { const zone = ctx.timeZone, today = dayOf(ctx.now, zone), clock = formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", hour12: ctx.units.hours === 12, timeZone: zone }), day = x => dayOf(x, zone);
  return { today, day, hm: x => clock.format(new Date(x)),
    dayWord: e => { const d = Math.max(today, day(e.a)); return d === today ? "Hoy" : d === today + 1 ? "Mañana" : sayDay(d, ctx.locale, { weekday: "short", day: "numeric" }); },
    mins: e => { const m = Math.round((e.b - e.a) / 60000); return m < 60 ? m + " min" : m % 60 ? Math.floor(m / 60) + " h " + (m % 60) + " min" : m / 60 + " h"; } }; };
const info = ctx => { const rows = ctx.state.events.filter(e => e.b > ctx.now); return { rows, it: pick(rows, ctx.now) || rows[0], F: fmt(ctx) }; };

widget = {
  layout: 2,
  initialState: { events: [], more: false, at: 0 }, refreshMinutes: EVERY,
  leftOut: { small: ["refresh"] },
  async load(ctx) {
    const p = n => String(n).padStart(2, "0"), iso = d => d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T00:00:00", from = new Date(ctx.now), to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7);
    const r = await connector.call("list_events", { startTime: iso(from), endTime: iso(to), orderBy: "startTime", pageSize: 25 }), ahead = rowsOf(r).filter(e => e.b > ctx.now);
    ctx.state.events = ahead.slice(0, 14); ctx.state.more = ahead.length > 14 || !!r.data?.nextPageToken; ctx.state.at = ctx.now;
  },
  timeline(ctx) { const at = ctx.state.events.filter(e => e.b > ctx.now).slice(0, 4).flatMap(e => [e.a - HOUR, e.a - TEN, e.a, e.a + TEN, e.b]);
    return [...new Set([...at, new Date(ctx.now).setHours(24, 0, 1), ctx.loadError ? ctx.state.at + LATE + 1000 : 0])].filter(x => x > ctx.now).sort((x, y) => x - y).slice(0, 40).map(at => ({ at, state: {} })); },
  relevantNow(ctx) { return ctx.state.events.some(e => !e.all && ctx.now >= e.a - TEN && ctx.now < e.a + TEN); },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  lockScreen: {
    circular: ctx => { const { it, F } = info(ctx); return VStack({ spacing: 0 }, Icon("calendar", { font: 15 }), Text(it ? (it.all ? "Hoy" : F.hm(it.a)) : "Libre", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6, privacy: true })); },
    rectangular: ctx => { const { it, F } = info(ctx); return it ? VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text(it.title, { font: 15, weight: "semibold", lineLimit: 1, privacy: true }),
      Text(F.dayWord(it) + " · " + (it.all ? "Todo el día" : F.hm(it.a)), { font: 15, lineLimit: 1, privacy: true }),
      Text(it.all ? "" : F.mins(it), { font: 15, color: "secondary", lineLimit: 1, privacy: true }))
      : VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text("Agenda", { font: 15, weight: "semibold" }), Text("Sin eventos", { font: 15, lineLimit: 1 })); },
    inline: ctx => { const { it, F } = info(ctx); return Text(it ? ((it.all ? "Hoy" : F.hm(it.a)) + " " + it.title).slice(0, 24) : "Sin eventos", { lineLimit: 1, privacy: true }); },
  },
  extraWide: ctx => widget.render(ctx),
  render(ctx) {
    const f = ctx.family, s = ctx.state, now = ctx.now, { rows, it, F } = info(ctx), again = side => round("arrow-clockwise", "Actualizar", "refresh", {}, { frameAlign: side });
    if (!it) { const [big, note, icon] = s.more || (ctx.loadError && now - s.at > LATE) ? ["Sin datos", "No cargado", "cloud-slash"] : !s.at ? ["Abriendo", "Un momento", "calendar"] : ["Agenda libre", "Sin eventos", "check-circle"];
      return VStack({ ...base, align: "leading", spacing: 2 }, HStack({ align: "top", maxWidth: "infinity" }, tile(icon), Spacer(), again("topTrailing")), Spacer(), hero(note, big, f === "small" ? 17 : 28, { weight: "semibold", minScale: 0.8 })); }
    const lineOf = e => (e.all ? F.dayWord(e) + " · Todo el día" : e.a <= now ? "Ahora · hasta " + F.hm(e.b) : F.dayWord(e) + " · " + F.mins(e)), when = e => (e.all ? F.dayWord(e) : F.hm(e.a)), label = e => (e.all ? "Todo el día" : e.a <= now ? "Ahora" : F.dayWord(e));
    const link = (e, kid) => (e.open ? Link(e.open, { label: "Abrir evento" }, kid) : kid), hz = { horizontal: 4 };
    if (f === "small") return List({ ...base, id: "events", spacing: 0, padding: hz }, Header({ height: 32 }, t("Agenda", 15, "semibold", LEFT)),
      [it, ...rows.filter(e => e !== it)].map(e => link(e, VStack({ align: "leading", spacing: 2, height: ctx.height - 64, ...LEFT }, second(label(e), 13, P),
        t(when(e), e.all ? 20 : 28, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.7, ...P }), t(e.title, 15, "semibold", { lineLimit: 2, minScale: 0.87, textAlign: "leading", ...P }), Spacer({ minLength: 0 })))));
    // Cada fila: la hora en una ficha fija y el título. La del evento que importa lleva el acento.
    const big = f !== "medium", size = big ? 15 : 13, xl = f === "extraLarge", n = { medium: 2, large: 5, extraLarge: 7, extraWide: 5 }[f], h = Math.floor((ctx.height - 68 - (xl ? 64 : 0)) / n);
    const row = e => { const hot = e === it, long = e.title.length > (big ? 22 : 27), on = hot ? ground : ink, bg = hot ? accent : well,
      chip = e.all ? Icon("calendar", { font: 17, color: on, width: 76, height: 32, background: bg, cornerRadius: 10 }) : t(e.a <= now ? "Ahora" : F.hm(e.a), 15, "bold", { color: on, background: bg, cornerRadius: 10, width: 76, height: 32, textAlign: "center", minScale: 0.87, ...P }),
      words = long ? t(F.dayWord(e) + " · " + e.title, size, "semibold", { lineLimit: 2, textAlign: "leading", ...LEFT, ...P })
        : VStack({ align: "leading", spacing: big ? 6 : 4, ...LEFT }, t(e.title, size, "semibold", P), second(lineOf(e), size, P));
      return link(e, HStack({ spacing: 12, height: h, ...LEFT }, chip, words)); };
    const list = List({ id: "events", spacing: 0 }, Header({ height: 32, padding: { trailing: 32 } }, t(rows.length + (s.more ? "+" : "") + " próximos", 17, "semibold", LEFT)), rows.map(row)),
      bar = HStack({ height: 32, ...LEFT }, Spacer(), again("trailing")), panel = ZStack({ align: "top", ...FULL }, list, bar);
    if (f === "extraWide") { const w = Math.floor((ctx.width - 40 - 32) / 2);
      return HStack({ ...base, padding: hz, align: "top", spacing: 32 }, link(it, VStack({ align: "leading", spacing: 6, width: w, maxHeight: "infinity", frameAlign: "topLeading" }, second(label(it), 15, P),
        t(when(it), 48, "bold", { accentable: true, ...P }), t(it.title, 20, "semibold", { lineLimit: 4, textAlign: "leading", ...LEFT, ...P }), Spacer(), second(lineOf(it), 15, P))), VStack({ width: w, maxHeight: "infinity" }, panel)); }
    // Extra grande: arriba la semana, con un punto por evento.
    const week = xl ? HStack({ spacing: 0, height: 56, ...LEFT }, Array.from({ length: 7 }, (_, i) => { const d = F.today + i, c = rows.filter(e => F.day(e.a) <= d && d <= F.day(e.b - 1)).length;
      return VStack({ spacing: 4, maxWidth: "infinity" }, second(sayDay(d, ctx.locale, { weekday: "narrow" }), 13), t(sayDay(d, ctx.locale, { day: "numeric" }), 15, "semibold", { color: i ? ink : accent }),
        HStack({ spacing: 3, height: 6 }, Array.from({ length: Math.min(c, 3) }, () => Circle({ width: 6, height: 6, fill: accent, ...P })))); })) : null;
    return xl ? VStack({ ...base, padding: hz, align: "leading", spacing: 8 }, week, panel) : ZStack({ ...base, padding: hz, align: "top" }, list, bar);
  },
};
