// Panel de salidas: lo que suena en Spotify, en violeta, crema y amarillo.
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
const { ground, well, ink, gray, accent, t, second, hero, tile, round, quiet, box, root: base } = system({
  ground: { light: "#F0E9DC", dark: "#0E0720" }, well: { light: "#E3D9C6", dark: "#1C1040" },
  ink: { light: "#260381", dark: "#F0E9DC" }, gray: { light: "#260381B3", dark: "#F0E9DCB3" },
  accent: { light: "#5D1BC3", dark: "#F0E23C" } });
const EVERY = 15, LATE = (EVERY - 1) * 60000, TEN = 600000, HOUR = 3600000, LEFT = { maxWidth: "infinity", frameAlign: "leading" }, P = { privacy: true };
const SPOT = /^https:\/\/open\.spotify\.com\/(track|episode)\/[A-Za-z0-9]+(\?|$)/, safe = u => (SPOT.test(u) && !/[\\\s]/.test(u) ? String(u) : ""), str = v => (typeof v === "string" ? v : "");

// Spotify no es de Google ni de Microsoft: los datos llegan tal como se ven en el chat, y la lectura va por toque si el iPhone la rechaza en load().
{ const call = connector.call, json = t => { try { const x = typeof t === "string" ? JSON.parse(t) : t; return typeof x === "object" ? x : null; } catch {} }, inner = d => (d && Object.keys(d).join() === "result" ? json(d.result) : null); connector.call = async (tool, input) => { const r = await call(tool, input), d = inner(r.data) ?? json(r.text) ?? (r.text[0] === "{" ? json("[" + r.text.replace(/\}\s*\n\{/g, "},{") + "]") : null) ?? r.data; return { text: r.text, data: d?.result === null && Object.keys(d).length === 1 ? null : inner(d) ?? d }; }; }
const read = async (ctx, tool, input) => { const s = ctx.state; if (s.byTap && !ctx.isTap) return null; if (s.tapUntil > ctx.now) input = s.tapInput; try { const r = await connector.call(tool, input); if (s.tapInput && !s.tapUntil) s.byTap = s.tapInput = null; s.tapUntil = 0; return s.byTap && !r.text && !r.data ? null : r; } catch (e) { if (e.confirm) { s.tapUntil = ctx.now + 20000; s.tapInput = input; } else if (!e.message.endsWith("only in an action, after a tap")) throw e; s.byTap = true; return null; } };

// Con nada sonando Spotify contesta {}. Otra forma es un fallo, para que ctx.loadError lo diga.
const trackOf = ({ data: d }) => { if (d && JSON.stringify(d) === "{}") return null;
  const e = d && d.currently_playing_entity; if (!e || typeof e.name !== "string") throw new Error("get_currently_playing gave another shape");
  return { name: e.name.slice(0, 100), artist: (Array.isArray(e.creators) ? e.creators.map(c => str(c && c.name)).filter(Boolean).join(", ") : "").slice(0, 100), album: str(e.parent && e.parent.name).slice(0, 100), url: safe(e.url),
    ms: +(e.playback && e.playback.duration_ms) || 0, bpm: Number.isFinite(e.bpm) ? Math.round(e.bpm) : null, saved: e.library_status === "SAVED" ? true : e.library_status === "NOT_SAVED" ? false : null }; };
const mmss = ms => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

widget = {
  layout: 2,
  initialState: { track: null, at: 0, byTap: null, tapInput: null, tapUntil: 0 }, refreshMinutes: EVERY,
  async load(ctx) { const r = await read(ctx, "get_currently_playing", {}); if (!r) return; ctx.state.track = trackOf(r); ctx.state.at = ctx.now; },
  timeline(ctx) { return ctx.state.tapUntil > ctx.now ? [{ at: ctx.state.tapUntil, state: { tapUntil: 0, tapInput: null } }] : []; },
  actions: { async refresh(ctx) { ctx.isTap = true; return widget.load(ctx); } },
  lockScreen: {
    circular: ctx => Icon("music-note", { font: 20, style: "fill" }),
    rectangular: ctx => { const tr = ctx.state.track; return tr ? VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text(tr.name, { font: 15, weight: "semibold", lineLimit: 1, privacy: true }), Text(tr.artist, { font: 15, lineLimit: 1, privacy: true }), Text(tr.album, { font: 15, color: "secondary", lineLimit: 1, privacy: true }))
      : VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text("Spotify", { font: 15, weight: "semibold" }), Text("Nada suena", { font: 15, lineLimit: 1 })); },
    inline: ctx => Text(ctx.state.track ? ("♪ " + ctx.state.track.name).slice(0, 24) : "Nada suena", { lineLimit: 1, privacy: true }),
  },
  extraWide: ctx => widget.render(ctx),
  render(ctx) {
    const f = ctx.family, s = ctx.state, now = ctx.now, tr = s.track, tap = !!s.byTap, armed = s.tapUntil > now, failed = !!ctx.loadError && now - s.at > LATE, stale = !!s.at && (tap || now - s.at > 2 * EVERY * 60000), hz = { horizontal: 4 };
    // Si la lectura va por toque, el botón lleva palabras hasta que hay datos.
    const words = tap && (armed || !s.at), again = side => (words ? quiet(armed ? "Toca otra vez" : "Cargar", "refresh", {}, { font: 13, width: 112, height: 32, frameAlign: side }) : round("arrow-clockwise", "Actualizar", "refresh", {}, { frameAlign: side }));
    if (!tr) { const [big, note, icon] = failed ? ["Sin datos", "No cargado", "cloud-slash"] : !s.at ? [tap ? "Sin cargar" : "Abriendo", "Spotify", "music-note"] : ["Nada suena", "En Spotify", "music-note"];
      return VStack({ ...base, align: "leading", spacing: 2 }, HStack({ align: "top", maxWidth: "infinity" }, tile(icon), Spacer(), again("topTrailing")), Spacer(), hero(note, big, f === "small" ? 17 : 28, { weight: "semibold", minScale: 0.8 })); }
    const link = kid => (tr.url ? Link(tr.url, { label: "Abrir en Spotify" }, kid) : kid);
    const meta = stale ? Text({ date: s.at, style: "relative" }, { font: 13, color: gray, lineLimit: 1, minScale: 0.7, width: 100, textAlign: "leading" }) : second("En Spotify", 13), chip = tr.bpm ? tr.bpm + " BPM" : "Suena", tag = t(chip, 13, "bold", { color: ground, background: accent, cornerRadius: 10, width: 84, height: 32, textAlign: "center", minScale: 0.87 });
    const title = (font, lines, o = {}) => t(tr.name, font, "bold", { lineLimit: lines, minScale: 0.87, textAlign: "leading", ...LEFT, ...P, ...o }), who = (font, lines) => second(tr.artist, font, { lineLimit: lines, minScale: 0.87, textAlign: "leading", ...LEFT, ...P });
    if (f === "small") return VStack({ ...base, align: "leading", spacing: 4 }, HStack({ align: "top", maxWidth: "infinity" }, words ? null : tag, Spacer(), again(words ? "trailing" : "topTrailing")), link(VStack({ align: "leading", spacing: 4, ...LEFT }, title(17, 2), who(15, 1), meta)));
    if (f === "medium") return VStack({ ...base, align: "leading", spacing: 6 }, HStack({ spacing: 8, align: "center", ...LEFT }, tag, meta, Spacer(), again("trailing")),
      link(VStack({ align: "leading", spacing: 6, ...LEFT }, title(20, 2), second(tr.artist + (tr.album ? " · " + tr.album : ""), 15, { minScale: 0.87, ...P }))));
    // Grande y más: el título arriba y los datos como filas de panel, cada una con su ficha. El dato destacado lleva además un borde.
    const edge = { color: ink, width: 2 }, xl = f === "extraLarge", rows = [tr.bpm ? [tr.bpm, "BPM · tempo", true] : null, tr.ms ? [mmss(tr.ms), "Duración", !tr.bpm] : null, tr.saved === null ? null : [tr.saved ? "Sí" : "No", "En tu biblioteca", false]].filter(Boolean);
    const fact = ([v, label, hot], i, all, h = 48) => HStack({ spacing: 12, height: h, ...LEFT }, t(v, 15, "bold", { color: hot ? ground : ink, background: hot ? accent : well, border: hot ? edge : undefined, cornerRadius: 10, width: 84, height: 32, textAlign: "center", minScale: 0.87, ...P }), (h > 48 ? Spacer() : null), second(label, 15));
    const album = tr.album ? VStack({ align: "leading", spacing: 4, padding: 12, background: well, cornerRadius: "concentric", ...LEFT }, second("Álbum", 15), t(tr.album, 20, "semibold", { lineLimit: 2, textAlign: "leading", ...LEFT, ...P })) : null;
    if (f === "extraWide") { const w = Math.floor((ctx.width - 40 - 32) / 2);
      return HStack({ ...base, padding: { horizontal: 4, bottom: 4 }, align: "top", spacing: 32 }, VStack({ align: "leading", spacing: 8, width: w, maxHeight: "infinity", frameAlign: "topLeading" }, HStack({ height: 32, ...LEFT }, meta), link(VStack({ align: "leading", spacing: 8, ...LEFT }, title(34, 4), who(20, 2))), Spacer()),
        VStack({ align: "leading", spacing: 4, width: w, maxHeight: "infinity", frameAlign: "topLeading" }, HStack({ height: 32, ...LEFT }, Spacer(), again("trailing")), rows.map(fact), Spacer(), album)); }
    const top = HStack({ spacing: 8, height: 32, ...LEFT }, meta, Spacer(), again("trailing"));
    if (xl) return VStack({ ...base, padding: { horizontal: 4, bottom: 4 }, align: "leading", spacing: 16 }, top, link(VStack({ align: "leading", spacing: 8, ...LEFT }, title(34, 3), who(20, 2))), Spacer(), rows.map((r, i, all) => fact(r, i, all, 56)), album);
    return VStack({ ...base, padding: hz, align: "leading", spacing: 6 }, top, link(VStack({ align: "leading", spacing: 6, ...LEFT }, title(28, 2), who(17, 2), tr.album ? second(tr.album, 15, { lineLimit: 1, minScale: 0.87, ...LEFT, ...P }) : null)), Spacer(), rows.map(fact));
  },
};
