// Panel de atajos: dónde estás y qué buscar cerca en Apple Maps, en violeta, crema y amarillo.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

// Paleta de la Z800 (morado) y del BMW (amarillo Schroth), con su gemelo claro.
const { ground, well, ink, accent, t, second, round, root: base } = system({
  ground: { light: "#F0E9DC", dark: "#0E0720" }, well: { light: "#E3D9C6", dark: "#1C1040" },
  ink: { light: "#260381", dark: "#F0E9DC" }, gray: { light: "#260381B3", dark: "#F0E9DCB3" },
  accent: { light: "#5D1BC3", dark: "#F0E23C" } });
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
// Cada atajo abre Apple Maps con una búsqueda cerca de donde estás. La gasolinera va en amarillo: es lo que más se busca en moto.
const CATS = [["Gasolina", "Gasolineras", "gas-pump", "Buscar gasolineras cerca"], ["Parking", "Aparcamientos", "letter-circle-p", "Buscar aparcamientos cerca"], ["Café", "Cafeterías", "coffee", "Buscar cafeterías cerca"], ["Comer", "Restaurantes", "fork-knife", "Buscar restaurantes cerca"],
  ["Farmacia", "Farmacias", "pill", "Buscar farmacias cerca"], ["Taller", "Talleres de motos", "wrench", "Buscar talleres de motos cerca"], ["Cajero", "Cajeros automáticos", "coins", "Buscar cajeros cerca"], ["Hotel", "Hoteles", "bed", "Buscar hoteles cerca"]];
const url = q => "https://maps.apple.com/?q=" + encodeURIComponent(q);

widget = {
  layout: 2,
  initialState: { place: "", at: 0 }, refreshMinutes: 60,
  leftOut: { small: ["refresh"] },
  async load(ctx) {
    try { const here = await location.current({ maxAge: 600, place: true }); ctx.state.place = here.place?.city ?? here.place?.name ?? ""; }
    catch (e) { ctx.state.place = ""; }
    ctx.state.at = ctx.now;
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  extraWide: ctx => widget.render(ctx),
  render(ctx) {
    const f = ctx.family, W = ctx.width, H = ctx.height, place = ctx.state.place || "Cerca de ti", again = side => round("arrow-clockwise", "Actualizar", "refresh", {}, { frameAlign: side });
    // Un atajo: toda la ficha es el enlace. El primero (gasolina) lleva el acento.
    const tile = ([word, q, icon, label], i, o) => { const hot = i === 0, on = hot ? ground : ink;
      return Link(url(q), { label }, o.row
        ? HStack({ spacing: 12, padding: { horizontal: 12 }, height: o.h, ...FULL, background: hot ? accent : well, cornerRadius: 10 }, Icon(icon, { font: 17, color: on }), t(word, 15, "semibold", { color: on, ...LEFT }))
        : VStack({ spacing: o.h > 60 ? 8 : 4, height: o.h, maxWidth: "infinity", background: hot ? accent : well, cornerRadius: 10 }, Spacer({ minLength: 0 }), Icon(icon, { font: o.big ? 28 : 17, color: on }), o.words ? t(word, o.big ? 17 : 13, "semibold", { color: on, minScale: 0.8 }) : null, Spacer({ minLength: 0 })));
    };
    const rowOf = (items, o, from = 0) => HStack({ spacing: 8, maxWidth: "infinity" }, items.map((c, i) => tile(c, from + i, o)));
    const grid = (n, cols, o) => VStack({ spacing: 8, ...FULL }, Array.from({ length: n / cols }, (_, r) => rowOf(CATS.slice(r * cols, r * cols + cols), o, r * cols)));
    const head = (size) => HStack({ align: "top", ...LEFT, padding: { trailing: 36 } }, VStack({ align: "leading", spacing: 2, ...LEFT }, second("Estás en", 15), t(place, size, "bold", { minScale: 0.7, accentable: true })), null);
    if (f === "small") return VStack({ ...base, align: "leading", spacing: 8 }, HStack({ spacing: 6, ...LEFT }, Icon("map-pin", { font: 17, color: accent }), t(place, 17, "semibold", { minScale: 0.7 })),
      VStack({ spacing: 8, maxWidth: "infinity" }, rowOf(CATS.slice(0, 2), { h: 40 }, 0), rowOf(CATS.slice(2, 4), { h: 40 }, 2)));
    if (f === "medium") return ZStack({ ...base, align: "topTrailing" }, VStack({ align: "leading", spacing: 8, ...FULL }, HStack({ spacing: 6, height: 32, ...LEFT, padding: { trailing: 36 } }, Icon("map-pin", { font: 17, color: accent }), t(place, 17, "semibold", { minScale: 0.7 })),
      rowOf(CATS.slice(0, 4), { h: 70, words: true }, 0)), again("topTrailing"));
    if (f === "extraWide") { const cw = Math.floor((W - 40 - 32) / 2);
      return ZStack({ ...base, align: "topTrailing" }, HStack({ align: "top", spacing: 32, ...FULL }, VStack({ align: "leading", spacing: 12, width: cw, maxHeight: "infinity" }, head(34), Spacer()),
        VStack({ width: cw, maxHeight: "infinity", padding: { top: 36 } }, grid(8, 2, { row: true, h: 60 }))), again("topTrailing")); }
    const xl = f === "extraLarge", n = xl ? 8 : 6, h = Math.floor((H - 32 - 56 - 12 - 8 - 8 * (n / 2 - 1)) / (n / 2));
    return ZStack({ ...base, align: "topTrailing" }, VStack({ align: "leading", spacing: 12, ...FULL }, head(28), grid(n, 2, { words: true, h, big: xl })), again("topTrailing"));
  },
};
