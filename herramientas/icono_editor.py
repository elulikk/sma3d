"""Ícono de SMA 3D Editor: el paisaje de la app, con la caja de selección encima."""
from PIL import Image, ImageDraw
from zona import RAIZ
S = 1024
im = Image.open(RAIZ / "app" / "public" / "icono-512.png").convert("RGBA").resize((S, S), Image.LANCZOS); d = ImageDraw.Draw(im)
A, B = 190, 834
d.rectangle((A, A, B, B), outline="#ffffff", width=46)
for x in (A + 23, B - 23):
    for y in (A + 23, B - 23):
        d.rectangle((x - 84, y - 84, x + 84, y + 84), fill="#d9582b", outline="#ffffff", width=30)
im.resize((192, 192), Image.LANCZOS).save(RAIZ / "app" / "editor" / "editor.png")
im.save(RAIZ / "editor" / "editor.ico", sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])
