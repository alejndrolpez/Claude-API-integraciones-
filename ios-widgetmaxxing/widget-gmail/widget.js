// Panel de salidas: tu correo sin leer de Gmail (pestaña Principal), en violeta, crema y amarillo.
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
const EVERY = 15, LATE = (EVERY - 1) * 60000, TEN = 600000, HOUR = 3600000, LEFT = { maxWidth: "infinity", frameAlign: "leading" }, P = { privacy: true };
const MAIL = /^https:\/\/mail\.google\.com\/mail\//, safe = u => (MAIL.test(u) && !/[\\\s]/.test(u) ? String(u) : ""), str = v => (typeof v === "string" ? v : "");


// De un remitente largo ("Tienda - Vendedor Básico") queda el nombre, hasta la última palabra entera que cabe.
const short = n => { const first = n.split(/\s+[-–|]\s+/)[0].trim() || n; return first.length <= 26 ? first : first.slice(0, 26).replace(/\s+\S*$/, "") || first.slice(0, 26); };
const QUERY = "is:unread in:inbox -category:promotions -category:updates -category:social -category:forums";
// Con 0 resultados Gmail contesta {}. Otra forma es un fallo, para que ctx.loadError lo diga y no se diga "todo leído" por error.
const rowsOf = ({ data: d }) => { if (d && JSON.stringify(d) === "{}") return [];
  if (!d || !Array.isArray(d.threads)) throw new Error("search_threads gave another shape");
  return d.threads.filter(x => x && Array.isArray(x.messages) && x.messages.length).map(x => { const m = x.messages[x.messages.length - 1], dn = (m.addressDisplayNames || []).find(a => a && a.emailAddress === m.sender);
    return { from: short(str(dn && dn.displayName) || str(m.sender).split("@")[0] || "Sin remitente"), subject: (str(m.subject) || "(sin asunto)").slice(0, 100), at: Date.parse(m.date) || +m.internalDate || 0, url: safe(x.viewUrl) }; }); };
const countsOf = ({ data: d }) => { if (!d || !Array.isArray(d.labels)) throw new Error("list_labels gave another shape");
  const n = id => { const l = d.labels.find(x => x && x.labelId === id); return l && Number.isFinite(l.threadsUnread) ? l.threadsUnread : null; }, unread = n("CATEGORY_PERSONAL");
  if (unread === null) throw new Error("list_labels has no Primary tab");
  return { unread, promo: n("CATEGORY_PROMOTIONS"), updates: n("CATEGORY_UPDATES"), social: n("CATEGORY_SOCIAL") }; };
const k = n => (!Number.isFinite(n) ? "–" : n < 1000 ? String(n) : (n / 1000).toFixed(n < 10000 ? 1 : 0).replace(".0", "") + "K");   // 169, 2.6K, 12K
const info = ctx => { const s = ctx.state, zone = ctx.timeZone, today = dayOf(ctx.now, zone), clock = formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", hour12: ctx.units.hours === 12, timeZone: zone });
  return { s, when: m => { const d = dayOf(m.at, zone); return d === today ? clock.format(new Date(m.at)) : d === today - 1 ? "Ayer" : today - d < 7 ? sayDay(d, ctx.locale, { weekday: "short" }) : sayDay(d, ctx.locale, { day: "numeric", month: "short" }); } }; };

widget = {
  layout: 2,
  initialState: { mails: [], unread: null, tabs: {}, at: 0 }, refreshMinutes: EVERY,
  leftOut: { small: ["refresh"] },
  async load(ctx) {
    const c = countsOf(await connector.call("list_labels", {})), all = rowsOf(await connector.call("search_threads", { query: QUERY, pageSize: 12, view: "THREAD_VIEW_SUMMARY" }));
    ctx.state.unread = c.unread; ctx.state.tabs = { promo: c.promo, updates: c.updates, social: c.social }; ctx.state.mails = all.slice(0, 10); ctx.state.at = ctx.now;
  },
  timeline(ctx) { return [new Date(ctx.now).setHours(24, 0, 1), ctx.loadError && ctx.state.at ? ctx.state.at + LATE + 1000 : 0].filter(x => x > ctx.now).sort((x, y) => x - y).map(at => ({ at, state: {} })); },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  lockScreen: {
    circular: ctx => VStack({ spacing: 0 }, Icon("envelope", { font: 15 }), Text(k(ctx.state.unread), { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 })),
    rectangular: ctx => { const m = ctx.state.mails[0]; return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text(k(ctx.state.unread) + " sin leer", { font: 15, weight: "semibold", lineLimit: 1 }),
      m ? Text(m.from, { font: 15, lineLimit: 1, privacy: true }) : Text("Principal", { font: 15, lineLimit: 1 }), m ? Text(m.subject, { font: 15, color: "secondary", lineLimit: 1, privacy: true }) : null); },
    inline: ctx => Text(k(ctx.state.unread) + " sin leer", { lineLimit: 1 }),
  },
  extraWide: ctx => widget.render(ctx),
  render(ctx) {
    const f = ctx.family, { s, when } = info(ctx), rows = s.mails, again = side => round("arrow-clockwise", "Actualizar", "refresh", {}, { frameAlign: side }), hz = { horizontal: 4 };
    const failed = !!ctx.loadError && ctx.now - s.at > LATE;
    if (!rows.length) { const [big, note, icon] = failed || (s.at && s.unread > 0) ? ["Sin datos", "No cargado", "cloud-slash"] : !s.at ? ["Abriendo", "Un momento", "envelope"] : ["Todo leído", "Nada pendiente", "check-circle"];
      return VStack({ ...base, align: "leading", spacing: 2 }, HStack({ align: "top", maxWidth: "infinity" }, tile(icon), Spacer(), again("topTrailing")), Spacer(), hero(note, big, f === "small" ? 17 : 28, { weight: "semibold", minScale: 0.8 })); }
    const link = (m, kid) => (m.url ? Link(m.url, { label: "Abrir correo" }, kid) : kid);
    if (f === "small") return List({ ...base, id: "mails", spacing: 0, padding: hz }, Header({ height: 32 }, t("Correo", 15, "semibold", LEFT)),
      rows.map(m => link(m, VStack({ align: "leading", spacing: 4, height: ctx.height - 64, ...LEFT }, HStack({ spacing: 6, align: "baseline", ...LEFT }, t(k(s.unread), 28, "bold", { contentTransition: "numericText", accentable: true }), second("sin leer", 13)),
        t(m.from, 15, "semibold", { minScale: 0.87, ...P }), second(m.subject, 13, { lineLimit: 2, textAlign: "leading", ...P }), Spacer({ minLength: 0 })))));
    // Cada fila: cuándo llegó en una ficha fija, y remitente y asunto. La más nueva lleva el acento.
    const big = f !== "medium", size = big ? 15 : 13, xl = f === "extraLarge", n = { medium: 2, large: 5, extraLarge: 7, extraWide: 5 }[f], h = Math.floor((ctx.height - 68 - (xl ? 64 : 0)) / n);
    const row = (m, i) => { const hot = !i, on = hot ? ground : ink, bg = hot ? accent : well, long = m.subject.length > (big ? 22 : 27) || m.from.length > (big ? 22 : 27),
      chip = t(when(m), 15, "bold", { color: on, background: bg, cornerRadius: 10, width: 76, height: 32, textAlign: "center", minScale: 0.87, ...P }),
      words = long ? t(m.from + " · " + m.subject, size, "semibold", { lineLimit: 2, textAlign: "leading", ...LEFT, ...P })
        : VStack({ align: "leading", spacing: big ? 6 : 4, ...LEFT }, t(m.from, size, "semibold", P), second(m.subject, size, P));
      return link(m, HStack({ spacing: 12, height: h, ...LEFT }, chip, words)); };
    const list = List({ id: "mails", spacing: 0 }, Header({ height: 32, padding: { trailing: 32 } }, t(k(s.unread) + " sin leer", 17, "semibold", LEFT)), rows.map(row)),
      bar = HStack({ height: 32, ...LEFT }, Spacer(), again("trailing")), panel = ZStack({ align: "top", ...FULL }, list, bar);
    const tabs = [["Promociones", s.tabs.promo], ["Novedades", s.tabs.updates], ["Social", s.tabs.social]];
    if (f === "extraWide") { const w = Math.floor((ctx.width - 40 - 32) / 2);
      return HStack({ ...base, padding: hz, align: "top", spacing: 32 }, VStack({ align: "leading", spacing: 6, width: w, maxHeight: "infinity", frameAlign: "topLeading" }, second("Principal · sin leer", 15), t(k(s.unread), 48, "bold", { accentable: true }), Spacer(),
        tabs.map(([name, v]) => HStack({ spacing: 8, ...LEFT }, second(name, 15), Spacer(), t(k(v), 15, "semibold")))), VStack({ width: w, maxHeight: "infinity" }, panel)); }
    // Extra grande: arriba, lo que espera en las otras pestañas.
    const strip = xl ? HStack({ spacing: 0, height: 56, ...LEFT }, tabs.map(([name, v]) => VStack({ align: "leading", spacing: 4, maxWidth: "infinity" }, second(name, 15), t(k(v), 20, "bold")))) : null;
    return xl ? VStack({ ...base, padding: hz, align: "leading", spacing: 8 }, strip, panel) : ZStack({ ...base, padding: hz, align: "top" }, list, bar);
  },
};
