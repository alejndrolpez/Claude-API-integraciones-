"""Genera un perfil de configuración (.mobileconfig) con 'Web Clips': iconos de pantalla de inicio
con la imagen crema/morado y que abren la app por su esquema de URL. Sin firmar: iOS lo avisa.
Se instala en Ajustes > General > VPN y gestión de dispositivos. Quitar el perfil quita los iconos."""
import io, plistlib, uuid, pathlib
from PIL import Image

HERE = pathlib.Path(__file__).parent
BLANK = "\u2800"   # nombre invisible bajo el icono
APPS = [  # archivo, etiqueta interna, esquema de URL
    ("mail", "Mail", "message://"), ("calendario", "Calendario", "calshow://"),
    ("notas", "Notas", "mobilenotes://"), ("recordatorios", "Recordatorios", "x-apple-reminderkit://"),
    ("mapas", "Mapas", "maps://"), ("youtube", "YouTube", "youtube://"),
    ("fotos", "Fotos", "photos-redirect://"), ("spotify", "Spotify", "spotify://"),
]

def icon(name):
    im = Image.open(HERE / "iconos" / f"{name}.png").convert("RGB").resize((180, 180), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, "PNG", optimize=True); return b.getvalue()

ID = "com.widgetmaxxing.iconos"
content = [{"PayloadType": "com.apple.webClip.managed", "PayloadVersion": 1, "PayloadIdentifier": f"{ID}.{n}",
            "PayloadUUID": str(uuid.uuid5(uuid.NAMESPACE_URL, f"{ID}.{n}")), "PayloadDisplayName": label,
            "URL": url, "Label": BLANK, "Icon": icon(n), "FullScreen": False, "IsRemovable": True, "Precomposed": True}
           for n, label, url in APPS]
profile = {"PayloadType": "Configuration", "PayloadVersion": 1, "PayloadIdentifier": ID, "PayloadUUID": str(uuid.uuid5(uuid.NAMESPACE_URL, ID)),
           "PayloadDisplayName": "Iconos crema y morado", "PayloadDescription": "Añade 8 iconos a la pantalla de inicio. Quita este perfil para quitarlos.",
           "PayloadOrganization": "Personal", "PayloadContent": content}
out = HERE / "iconos.mobileconfig"
out.write_bytes(plistlib.dumps(profile, fmt=plistlib.FMT_XML))
print(out, out.stat().st_size, "bytes")
