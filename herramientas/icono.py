"""Ícono de la app: cerros, sol y el Lácar."""
from PIL import Image, ImageDraw
from zona import RAIZ
S = 1024
im = Image.new("RGBA", (S, S)); d = ImageDraw.Draw(im)
m = Image.new("L", (S, S)); ImageDraw.Draw(m).rounded_rectangle((0, 0, S - 1, S - 1), 220, fill=255)
d.rectangle((0, 0, S, S), fill="#f3c98b")
d.ellipse((600, 150, 800, 350), fill="#fff3dc")
d.polygon([(0, 560), (330, 210), (560, 520), (700, 380), (1024, 640), (1024, 1024), (0, 1024)], fill="#4d6b68")
d.polygon([(330, 210), (225, 322), (300, 350), (350, 315), (420, 331)], fill="#ffffff")
d.polygon([(0, 700), (250, 520), (520, 700), (800, 560), (1024, 720), (1024, 1024), (0, 1024)], fill="#c4562a")
d.rectangle((0, 700, S, S), fill="#1c4f6b")
for y, a, b in ((780, 180, 620), (850, 420, 880), (920, 140, 480)):
    d.rounded_rectangle((a, y, b, y + 20), 10, fill="#6fa9bf")
im.putalpha(m)
P = RAIZ / "app" / "public"
im.resize((512, 512), Image.LANCZOS).save(P / "icono-512.png")
im.resize((192, 192), Image.LANCZOS).save(P / "icono-192.png")
im.save(P / "sma3d.ico", sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])
