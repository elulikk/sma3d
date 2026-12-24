"""Carteles, tachos y demás muebles de las esquinas del pueblo, lugar por lugar. Los lee 9_muebles.py.

Para sumar uno: una línea en su lugar (o un lugar nuevo). Nada de esto está medido: sale de fotos y va a ojo.
- Coordenadas como las muestra la app: (E, N) en metros.
- `rumbo`: hacia dónde mira el frente, en grados (0 = norte, 90 = este), como en la app.
- Los tipos y los datos que acepta cada uno están en app/src/sueltos.ts. Texto solo si se lee en la foto: si no, la app pone renglones.
"""

# Carteles que se repiten
INFORMATIVO = dict(color="#2f5d8f", marco="#c57f36", fondo="#eef0ec", banda="#2f5d8f")     # blanco y azul con marco de madera anaranjada
BLANCO_AZUL = dict(color="#2f5d8f", fondo="#eef0ec", banda="#2f5d8f")
AZUL = dict(color="#8a9096", fondo="#245a96", banda="#1b477a", letra="#eef0ec")
VERDE = dict(color="#3c4a3a", fondo="#2f7a46", banda="#eef0ec", alto=0.55)

LUGARES = {                                                         # (tipo, (E, N), rumbo, datos)
    "San Martín y Emilio Frei": [
        ("tacho", (50.05, -0.95), 160, None),
        ("cartel-poste", (54.3, 9.8), 115, INFORMATIVO),
        ("poste-bajo", (52.15, 0.55), 140, dict(color="#dcab1f", fondo="#eef0ec", banda="#2f7a46")),
        ("cartel-madera", (46.9, 11.2), 127, dict(ancho=1.9, alto=0.55, base=0.2)),
        ("maceton", (55.8, 12.45), 0, None),
        ("maceton", (47.55, 31.6), 0, None),
        ("maceton", (47.15, 32.5), 0, dict(ancho=0.52)),
        ("tronco-banco", (45.75, 35.75), 67, dict(largo=2.4)),        # a lo largo del cordón de Frei
    ],
    "Banco Nación, vereda de San Martín": [
        ("cartel-madera", (92.0, 1.3), 300, dict(color="#4a2f1e", ancho=1.3, alto=0.5, base=0.25)),
        ("poste-bajo", (68.6, -10.0), 338, dict(color="#4a2f1e", fondo="#eef0ec", banda="#4a2f1e", alto=0.35, ancho=0.26)),
        ("poste-bajo", (74.4, -7.6), 338, dict(color="#4a2f1e", fondo="#eef0ec", banda="#4a2f1e", alto=0.35, ancho=0.26)),
        ("poste-bajo", (80.2, -5.2), 338, dict(color="#4a2f1e", fondo="#eef0ec", banda="#4a2f1e", alto=0.35, ancho=0.26)),
    ],
    "Plaza Sarmiento, San Martín y Elordi": [
        ("cartel-madera", (449.2, 169.7), 205, dict(ancho=1.9, alto=0.72, base=0.55, texto="Plaza Sarmiento")),
        ("farol", (443.2, 171.8), 205, None),
        ("poste-bajo", (443.1, 170.8), 205, dict(color="#b3261c", alto=0.62)),
        ("poste-bajo", (449.6, 177.0), 205, VERDE),
    ],
    "General Roca y Elordi": [
        ("cartel-poste", (404.9, 286.0), 225, AZUL),
        ("cartel-poste", (392.3, 291.8), 180, BLANCO_AZUL),
        ("gabinete", (400.3, 287.35), 202, None),
    ],
    "San Martín y Mariano Moreno": [
        ("cartel-poste", (1.6, -20.6), 236, INFORMATIVO),
        ("tacho", (3.2, -17.6), 0, dict(tablas=True, color="#9a6a3c", alto=0.55, ancho=0.4)),     # el cestito de madera, en el césped
        ("tacho", (9.55, -17.85), 0, dict(color="#2b2e31")),
        ("tacho", (10.2, -32.7), 0, dict(color="#2b2e31")),
    ],
}

# Cosas largas que siguen un recorrido: (tipo, puntos (E, N), datos, largo de cada tramo)
RECORRIDOS = [
    ("murete", [(-2.6, -17.7), (-0.6, -19.55), (12.5, -13.9)], None, 2.0),      # borde del césped, esquina de Moreno
    ("murete", [(130.9, 50.8), (132.6, 46.3)], None, 2.0),          # Artesanías Neuquinas: atrás de la vereda, a la derecha del camino a la puerta
]

# Cordón pintado de amarillo: la parte del contorno de la manzana a menos de tantos metros de un punto (E, N)
AMARILLOS = [
    ((55.5, 5.5), 6.0),                                             # San Martín y Emilio Frei
    ((330.2, 118.4), 6.5), ((336.2, 105.3), 6.5), ((316.7, 113.0), 6.5), ((322.4, 98.8), 6.5),      # las cuatro esquinas de Belgrano
    ((362.4, 117.4), 9.0),                                          # frente a la Policía
    ((203.8, 64.8), 6.5), ((209.6, 51.1), 6.5), ((217.5, 70.7), 6.5), ((223.4, 56.9), 6.5),         # Drury (Registro Civil, Tío Paco)
    ((153.9, 42.1), 6.5), ((158.5, 31.0), 6.5),                     # Rosas (Turismo)
    ((99.7, 4.9), 7.0),                                             # Coronel Pérez
    ((-99.9, -65.5), 8.0),                                          # el hotel de Rivadavia
]
