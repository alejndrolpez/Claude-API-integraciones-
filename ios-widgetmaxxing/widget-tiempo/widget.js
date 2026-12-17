// Panel de salidas: el tiempo donde estás (ºC, español), en violeta, crema y amarillo.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

// Paleta de la Z800 (morado) y del BMW (amarillo Schroth), con su gemelo claro.
const { ground, well, ink, gray, accent, t, second, round, tile, root: base } = system({
  ground: { light: "#F0E9DC", dark: "#0E0720" }, well: { light: "#E3D9C6", dark: "#1C1040" },
  ink: { light: "#260381", dark: "#F0E9DC" }, gray: { light: "#260381B3", dark: "#F0E9DCB3" },
  accent: { light: "#5D1BC3", dark: "#F0E23C" } });
const LEFT = { maxWidth: "infinity", frameAlign: "leading" }, DIG = { monospacedDigit: true }, EVERY = 30, HOUR = 3600000;
const deg = v => Math.round(v) + "°";
const WORD = c => (c <= 1 ? "Despejado" : c === 2 ? "Poco nuboso" : c === 3 ? "Nublado" : c <= 48 ? "Niebla" : c <= 57 ? "Llovizna" : c <= 67 ? "Lluvia" : c <= 77 ? "Nieve" : c <= 82 ? "Chubascos" : c <= 86 ? "Nieve" : "Tormenta");
const ICON = (c, day) => (c === 0 ? (day ? "sun" : "moon") : c <= 2 ? (day ? "cloud-sun" : "cloud-moon") : c === 3 ? "cloud" : c <= 48 ? "cloud-fog" : c <= 67 || (c >= 80 && c <= 82) ? "cloud-rain" : c <= 77 || c <= 86 ? "cloud-snow" : "cloud-lightning");
const short = s => String(s || "").split(/ de /)[0].slice(0, 16);

// Lee el estado: el tramo de hora que ya empezó vale por «ahora» entre dos cargas.
const info = ctx => { const w = ctx.state.w; if (!w) return null;
  const at = w.hours.filter(h => h.at <= ctx.now).pop() ?? w.hours[0], fresh = at && ctx.now - at.at < HOUR, today = w.days.filter(d => d.at <= ctx.now).pop() ?? w.days[0];
  return { w, code: fresh ? at.code : w.code, day: fresh ? at.day : w.day, temp: fresh ? at.temp : w.temp, today, next: w.hours.filter(h => h.at > ctx.now), days: w.days.filter(d => d.at >= today.at) }; };

widget = {
  layout: 2,
  initialState: { w: null, place: "", err: "", at: 0 }, refreshMinutes: EVERY,
  leftOut: { small: ["refresh"] },
  async load(ctx) {
    let here;
    try { here = await location.current({ maxAge: 600, place: true }); } catch (e) { if (!ctx.state.w) throw e; ctx.state.w = null; ctx.state.place = ""; ctx.state.err = "location"; return; }
    const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=" + here.latitude.toFixed(2) + "&longitude=" + here.longitude.toFixed(2)
      + "&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset"
      + "&forecast_days=7&timezone=auto&timeformat=unixtime&temperature_unit=" + ctx.units.temperature);
    if (!r.ok) throw new Error("HTTP " + r.status + " for forecast: " + (await r.text()).slice(0, 200));
    const d = await r.json();
    ctx.state.w = { zone: d.timezone, temp: d.current.temperature_2m, code: d.current.weather_code, day: d.current.is_day === 1,
      hours: d.hourly.time.map((x, i) => ({ at: x * 1000, temp: d.hourly.temperature_2m[i], code: d.hourly.weather_code[i], day: d.hourly.is_day[i] === 1 })).filter(h => h.at > ctx.now - 2 * HOUR).slice(0, 30),
      days: d.daily.time.map((x, i) => ({ at: x * 1000, hi: d.daily.temperature_2m_max[i], lo: d.daily.temperature_2m_min[i], code: d.daily.weather_code[i], rise: d.daily.sunrise[i] * 1000, set: d.daily.sunset[i] * 1000 })) };
    ctx.state.place = here.place?.city ?? here.place?.name ?? ""; ctx.state.err = ""; ctx.state.at = ctx.now;
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  timeline(ctx) { const next = Math.ceil((ctx.now + 1000) / HOUR) * HOUR; return Array.from({ length: 6 }, (_, i) => ({ at: next + i * HOUR, state: {} })); },
  lockScreen: {
    circular: ctx => { const i = info(ctx); return VStack({ spacing: 0 }, Icon(i ? ICON(i.code, i.day) : "cloud", { font: 15 }), Text(i ? deg(i.temp) : "--", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const i = info(ctx); return i ? VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text(short(ctx.state.place) || "Aquí", { font: 15, weight: "semibold", lineLimit: 1 }), Text(deg(i.temp) + " · " + WORD(i.code), { font: 15, lineLimit: 1, minScale: 0.8 }),
      Text("Máx " + deg(i.today.hi) + " · Mín " + deg(i.today.lo), { font: 15, color: "secondary", lineLimit: 1, minScale: 0.8 }))
      : VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text("Tiempo", { font: 15, weight: "semibold" }), Text("Sin datos", { font: 15, lineLimit: 1 })); },
    inline: ctx => { const i = info(ctx); return Text(i ? (deg(i.temp) + " " + WORD(i.code)).slice(0, 24) : "Tiempo sin datos", { lineLimit: 1 }); },
  },
  extraWide: ctx => widget.render(ctx),
  render(ctx) {
    const f = ctx.family, W = ctx.width, I = info(ctx), again = side => round("arrow-clockwise", "Actualizar", "refresh", {}, { frameAlign: side });
    if (!I) { const [big, note, icon] = ctx.loadError || ctx.state.err ? ["Sin datos", "No cargado", "cloud-slash"] : ["Buscando", "Tu ubicación", "map-pin"];
      return VStack({ ...base, align: "leading", spacing: 2 }, HStack({ align: "top", maxWidth: "infinity" }, tile(icon), Spacer(), again("topTrailing")), Spacer(), second(note, 15), t(big, f === "small" ? 20 : 28, "bold", { minScale: 0.8, accentable: true })); }
    const { w, code, day, temp, today, next, days } = I, zone = w.zone ?? ctx.timeZone, is12 = ctx.units.hours === 12, place = short(ctx.state.place) || "Aquí";
    const hour = ms => is12 ? new Intl.DateTimeFormat(ctx.locale, { hour: "numeric", hour12: true, timeZone: zone }).format(new Date(ms)).replace(/\s/g, "") : new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: zone }).format(new Date(ms)).slice(0, 2) + " h";
    const clock = ms => new Intl.DateTimeFormat(ctx.locale, { hour: "numeric", minute: "2-digit", hour12: is12, timeZone: zone }).format(new Date(ms));
    const dayName = (d, i) => (i === 0 ? "Hoy" : new Intl.DateTimeFormat(ctx.locale, { weekday: "short", timeZone: zone }).format(new Date(d.at + 12 * HOUR)).replace(".", ""));
    const span = "Máx " + deg(today.hi) + " · Mín " + deg(today.lo);
    const hero = (size = 34) => VStack({ align: "leading", spacing: 2, ...LEFT }, second(place, 15, { minScale: 0.8 }), t(deg(temp), size, "bold", { contentTransition: "numericText", accentable: true }));
    const cell = (h, hot) => VStack({ spacing: 4, width: 48 }, second(hot ? "Ahora" : hour(h.at), 15, { fixedSize: true }), Icon(ICON(h.code, h.day), { font: 17, color: ink }),
      t(deg(h.temp), 15, "bold", { ...DIG, fixedSize: true, color: hot ? ground : ink, background: hot ? accent : well, cornerRadius: 8, width: 48, height: 24, textAlign: "center" }));
    const strip = n => HStack({ spacing: 0, maxWidth: "infinity" }, [{ at: 0, temp, code, day }, ...next].slice(0, n).map((h, i) => [i ? Spacer({ minLength: 0 }) : null, cell(h, i === 0)]));
    const skyLine = VStack({ align: "leading", spacing: 8, ...LEFT }, HStack({ spacing: 6 }, Icon(ICON(code, day), { font: 17, color: accent }), t(WORD(code), 15, "semibold", { minScale: 0.8 })), second(span, 13, { minScale: 0.85 }));
    const dayRow = (d, i, rw, h) => { const bar = rw - 76 - 26 - 36 - 36 - 32, lo = Math.min(...w.days.map(x => x.lo)), hi = Math.max(...w.days.map(x => x.hi)), at = v => bar * (v - lo) / Math.max(1, hi - lo), right = { ...DIG, width: 36, frameAlign: "trailing" };
      return HStack({ spacing: 8, height: h, maxWidth: "infinity" }, t(dayName(d, i), 15, "bold", { color: i ? ink : ground, background: i ? well : accent, cornerRadius: 10, width: 76, height: 32, textAlign: "center" }),
        ZStack({ width: 26 }, Icon(ICON(d.code, true), { font: 17, color: ink })), second(deg(d.lo), 15, right),
        ZStack({ align: "leading", width: bar, height: 8 }, Capsule({ fill: well, width: bar, height: 8 }), Capsule({ fill: accent, width: Math.max(8, at(d.hi) - at(d.lo)), height: 8, offset: { x: at(d.lo) } })), t(deg(d.hi), 15, "semibold", right)); };
    const sun = HStack({ spacing: 16, ...LEFT }, [["Amanece", today.rise], ["Anochece", today.set]].map(([k, v]) => VStack({ align: "leading", spacing: 2, ...LEFT }, second(k, 13), t(clock(v), 15, "bold", DIG))));
    if (f === "small") return VStack({ ...base, align: "leading", spacing: 4 }, hero(), Spacer({ minLength: 0 }), HStack({ spacing: 6 }, Icon(ICON(code, day), { font: 17, color: accent }), t(WORD(code), 13, "semibold", { minScale: 0.8 })), second(span, 13, { minScale: 0.85 }));
    if (f === "medium") return ZStack({ ...base, align: "topTrailing" }, HStack({ align: "top", spacing: 12, ...FULL }, VStack({ align: "leading", spacing: 0, width: 128, maxHeight: "infinity" }, hero(), Spacer({ minLength: 0 }), skyLine),
      VStack({ spacing: 0, ...FULL }, Spacer({ minLength: 0 }), strip(3))), again("topTrailing"));
    const head = HStack({ align: "top", spacing: 12, ...LEFT }, VStack({ width: 128 }, hero()), skyLine, f === "extraWide" ? null : again("topTrailing"));
    if (f === "extraWide") { const cw = Math.floor((W - 40 - 32) / 2);
      return ZStack({ ...base, align: "topTrailing" }, HStack({ align: "top", spacing: 32, ...FULL }, VStack({ align: "leading", spacing: 12, width: cw, maxHeight: "infinity" }, head, strip(6), Spacer(), sun),
        VStack({ spacing: 0, width: cw, maxHeight: "infinity" }, Spacer({ height: 32 }), days.slice(0, 6).map((d, i) => dayRow(d, i, cw, 44)))), again("topTrailing")); }
    const xl = f === "extraLarge", n = xl ? 5 : 3, rh = xl ? 48 : 56;
    return VStack({ ...base, align: "leading", spacing: 8 }, head, strip(xl ? 5 : 4),
      VStack({ spacing: 0, ...LEFT }, days.slice(0, n).map((d, i) => dayRow(d, i, W - 40, rh))), xl ? Spacer({ minLength: 0 }) : null, xl ? sun : null);
  },
};
