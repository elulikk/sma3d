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
    "La plaza, sobre Rosas": [*[("bolardo", q, 67, dict(color="#7a5334")) for q in ((129.2, 60), (127.5, 64), (125.8, 68), (122.4, 76), (120.7, 80), (119.05, 84), (117.35, 88), (115.65, 92), (113.95, 96))], ("farola", (126.75, 66), 67, None), ("farola", (116.6, 90), 67, None)],      # bolardos de madera y faroles altos
    "Perito Moreno y Elordi, Parques": [("poste-caja", (354.6, 393.2), 200, dict(calado=1)), ("parada", (374.6, 401.4), 157, None)],
    "Roca, frente a Bomberos": [("cartel-madera", (649.2, 380.4), 339, dict(ancho=1.6, alto=.6, base=1.6))],
    "801 San Martín, la esquina": [("cartel-redondo", (115.0, 6.8), 300, dict(ancho=.95))],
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
        ("farola", (412.5, 288.4), 157, None),     # el farol verde de Roca
        ("tacho", (383.9, 308.6), 0, dict(color="#1b1d1f")),     # frente a MAG: lugar supuesto, en la captura no se ve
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
ESQUINA_AMARILLA = 6.4             # metros de cada lado, en las esquinas de San Martín que no están anotadas
AMARILLOS = [
    ((55.5, 5.5), 6.0),                                             # San Martín y Emilio Frei
    ((330.2, 118.4), 6.5), ((336.2, 105.3), 6.5), ((316.7, 113.0), 6.5), ((322.4, 98.8), 6.5),      # las cuatro esquinas de Belgrano
    ((362.4, 117.4), 9.0),                                          # frente a la Policía
    ((203.8, 64.8), 6.5), ((209.6, 51.1), 6.5), ((217.5, 70.7), 6.5), ((223.4, 56.9), 6.5),         # Drury (Registro Civil, Tío Paco)
    ((153.9, 42.1), 6.5), ((158.5, 31.0), 6.5),                     # Rosas (Turismo)
    ((99.7, 4.9), 7.0),                                             # Coronel Pérez
    ((882.5, 358.5), 9.0), ((893, 342.5), 9.0),                     # San Martín y Curruhuinca, las dos esquinas de Koessler
    ((507.4, 637.0), 7.0), ((496.0, 642.0), 7.2),                   # Mascardi, las dos veredas del puente del Pocahullo
    ((422.03, -104.47), 9.0),                                          # la esquina del BPN, Belgrano y Obeid
    ((-99.9, -65.5), 8.0),                                          # el hotel de Rivadavia
]

# Patios de bar en la vereda, frente por frente. Los lee 10_calle.py. `centro`: el medio de la pared (E, N); `mira`: hacia dónde da, en grados.
# Cada cosa: (tipo, metros a la derecha de quien mira el frente, metros hacia la calle, giro sobre `mira`, datos). Todo estimado a ojo.
# Entre los canteros y el cordón quedan más de 2,5 m para caminar, y el medio queda libre hasta la puerta.
OSCURA = dict(color="#3a3430")         # mesa y sillas de madera oscura

PATIOS = {
    "Patagonia Plaza Hotel": dict(centro=(-102.0, -62.1), mira=157, cosas=[
        ("ligustro", -5.6, 1.2, 0, dict(largo=3.4, alto=1.3)), ("ligustro", 5.6, 1.2, 0, dict(largo=3.4, alto=1.3)), ("maceton", -1.7, .7, 0, None), ("maceton", 1.7, .7, 0, None),
    ]),
    "Merken, San Martín y Rivadavia": dict(centro=(-128.5, -97.25), mira=23, cosas=[
        ("maceton", -1.5, .7, 0, None), ("maceton", 1.5, .7, 0, None),
    ]),
    "Merken, sobre la avenida": dict(centro=(-132.4, -97.15), mira=338, cosas=[("mesa-sombrilla", -.4, 1.7, 0, dict(banda="#ece8dc"))]),
    "836631006, San Martín": dict(centro=(-144.55, -80.75), mira=158, cosas=[("cruz-pared", 2.4, .05, 0, None), ("cantero-arbustos", -5, 1.7, 0, None)]),
    "1261 San Martín": dict(centro=(735.25, 292.45), mira=158, cosas=[
        ("cantero-arbustos", -7.5, 2.9, 0, None), ("cantero-rosas", 0, 2.9, 0, None), ("cantero-arbustos", 3.4, 2.9, 0, None), ("cantero-rosas", 10, 2.9, 0, None),
        *[("reja-cantero", s, o, 0, None) for s, o in ((-10.72, 3.17), (-3.1, 3.0), (6.74, 2.67))],      # alrededor de los tres árboles
        ("cartel-redondo", 8.6, 1.2, 0, dict(con="pared", ancho=1, base=2.9, fondo="#efe6cf", letra="#4a2c18", color="#4a2c18")),
    ]),
    "1301 San Martín, sobre la avenida": dict(centro=(752.4, 299.4), mira=158, cosas=[("ligustro", 0, 2.6, 0, dict(largo=5, alto=.9))]),
    "1301 San Martín, sobre el costado": dict(centro=(754.9, 315.8), mira=67, cosas=[("cantero-arbustos", -4, 1.9, 0, None), ("cantero-arbustos", 3, 1.9, 0, None)]),
    # Enfrente, el lote de la esquina: cerco vivo de unos 2 m y un cartel de tablas sin letras (el de la foto no se leía)
    "Frente al 1301, la esquina": dict(centro=(787.5, 292.5), mira=300, cosas=[
        ("cartel-madera", 0, -1.6, 0, dict(ancho=3, alto=1.5, base=.55)), *[("piedra", s, o, g, None) for s, o, g in ((-1.9, -.7, 20), (-.6, -.5, 75), (.9, -.6, 140), (2, -.8, 200))],
    ]),
    "Frente al 1301, sobre la avenida": dict(centro=(803.0, 299.4), mira=336, cosas=[("seto-variado", s, -.7, 0, dict(largo=6, alto=a)) for s, a in ((9.5, 1.8), (3.5, 2), (-2.5, 1.9), (-8.5, 2.05), (-14.5, 1.8))] + [
        ("parada", 6, 4.6, 0, None), *[("seto-variado", s, .5, 0, dict(largo=1.6, ancho=.8, alto=.9, color="#7a3a30")) for s in (11, 1, -10)],      # matas rojas al pie del cerco
    ]),
    "Escuela de 1201, la esquina": dict(centro=(640.0, 253.6), mira=157, cosas=[("refugio", 0, 4.3, 0, None), ("cartelera", 7.5, .9, 0, None)]),
    "815953944, la entrada": dict(centro=(346.05, 91.94), mira=249, cosas=[("pergola", .4, 1.05, 0, dict(ancho=3.4, alto=2.75, hondo=1.7)), ("maceton", -2.2, .8, 0, None), ("maceton", 3, .8, 0, None)]),
    "801 San Martín, sobre Pérez": dict(centro=(126.6, -14.2), mira=248, cosas=[
        ("maceton", -21.5, 1.3, 0, dict(color="#e6e3da", ancho=.9)),
    ]),
    "Merken, sobre Rivadavia": dict(centro=(-123.5, -105.65), mira=68, cosas=[
        ("cartel-pared", 5, .14, 0, dict(fondo="#3a4a5c", marco="#26292b", ancho=4, alto=2.5, base=3.4)),      # la pantalla, en la pared larga
        *[("mesa-sombrilla", s, 7.7, 0, dict(banda="#ece8dc")) for s in (-3.4, 0, 3.4)], ("maceton", -5.6, 7.5, 0, None), ("maceton", 5.6, 7.5, 0, None),
    ]),
    "Frente al 1301, sobre el costado": dict(centro=(792.1, 281.4), mira=247.5, cosas=[("seto-variado", s, -.7, 0, dict(largo=5.5, alto=a)) for s, a in ((5.2, 1.9), (-.3, 2), (-5.8, 1.8))]),
    "1398 San Martín, la puerta": dict(centro=(888.0, 364.2), mira=208, cosas=[
        ("ligustro", -3, 1.7, 0, dict(largo=4.4, ancho=.9, alto=.95)), ("cantero-pasto", -3, 3.1, 0, dict(largo=4.2)), ("ligustro", 4.7, 1.9, -14, dict(largo=2.4, ancho=1.3, alto=1.2)),
    ]),
    "1398 San Martín, sobre Curruhuinca": dict(centro=(881.6, 375.5), mira=252, cosas=[
        ("ligustro", 6.2, 2.2, 0, dict(largo=3.6, ancho=1, alto=.9)), ("ligustro", 1.6, 2.2, 0, dict(largo=3.6, ancho=1, alto=1.05)), ("banco", -4, 1.9, 0, None),
    ]),
    "Municipalidad, sobre Roca": dict(centro=(120.5, 136.9), mira=338, cosas=[
        ("ciervo", 0, 2.4, 0, None), ("cantero-rosas", -4, 1.2, 0, None), ("cantero-rosas", 4, 1.2, 0, None), ("cantero-rosas", 8.5, 1.2, 0, None),
    ]),
    "Loretta II, la explanada": dict(centro=(864.4, 352.9), mira=112, cosas=[("bolardo", s, d, 0, dict(color="#d8d2c4", alto=1)) for s, d in ((-2.5, 3.8), (0, 4.8), (2.5, 3.8))]),
    "Loretta II, sobre Curruhuinca": dict(centro=(854.4, 372.0), mira=67, cosas=[
        ("cantero-pasto", -5, 3.6, 0, dict(largo=3.4)), ("cantero-arbustos", 0, 3.6, 0, None), ("cantero-pasto", 5, 3.6, 0, dict(largo=3.4)),
    ]),
    "1398 San Martín, sobre Koessler": dict(centro=(897.8, 364.4), mira=163, cosas=[("maceton", 1.9, .75, 0, None), ("maceton", -1.9, .75, 0, None)]),
    "Paseo del Solar": dict(centro=(368.8, 117.85), mira=337, cosas=[
        ("pizarra", -2.3, 1.9, -10, None), ("mesa-bar", 4.6, 1.2, 0, None), ("maceton", 2.2, 1.2, 0, None), ("maceton", -4.6, 1.2, 0, None),
        ("cartel-colgante", 4.2, 1.12, 0, dict(texto="PASEO DEL SOLAR", ancho=.5, alto=2.4, base=3)),
        *[("cartel-colgante", s, 1.12, 0, dict(alto=1, base=3, fondo=c)) for s, c in ((-7, "#b3402f"), (-4.2, "#d9a441"), (7, "#2f5f7e"))],      # banderolas en la baranda
    ]),
    "Policía, sobre la avenida": dict(centro=(356.59, 112.68), mira=337, cosas=[
        *[("farol-pared", s, .05, 0, None) for s in (-1.9, 1.9)], *[("cantero-rosas", s, 1.6, 0, None) for s in (2.6, 5)], ("murete", -6.03, 1.4, 0, dict(color="#9a5a42", largo=.5, alto=1.3)),      # el pilar de ladrillo, junto al portón
    ]),
    "Villegas, el local de pórticos de piedra": dict(centro=(678.5, 134.8), mira=157, cosas=[("pergola", 0, 1.0, 0, dict(ancho=8.6, alto=2.7, hondo=1.1))]),
    "Villegas, la casa violeta": dict(centro=(667.95, 130.35), mira=157, cosas=[("cantero-rosas", -.6, 1.15, 0, None), ("cantero-rosas", -4.6, 1.15, 0, None)]),
    "Nevada Ski Rental": dict(centro=(366.2, 134.95), mira=157, cosas=[("cantero-arbustos", 4.6, 2.2, 0, None), ("pizarra-blanca", -2.4, 1.6, 12, None), ("bolardo", -5, 2.6, 0, dict(color="#e0701f")), ("poste-caja", -6.6, 2.6, 0, None)]),
    "Parques Nacionales, la esquina": dict(centro=(6.8, -16.9), mira=157, cosas=[
        *[("murete", s, -.4, 0, dict(largo=3.4, alto=h)) for s, h in ((-3.6, .5), (0, .42), (3.6, .55))],      # piedras sueltas, a distinto alto
        ("cartel-redondo", -1.6, -1.9, 0, dict(con="postes", texto="PARQUES", ancho=1.5, base=1.1, color="#6b4a30", fondo="#2f5a44", letra="#f0e6cf")),
        *[("seto-variado", s, -1.3, 0, dict(largo=2, ancho=.8, alto=.7)) for s in (1.4, 4)],
    ]),
    "815761710, San Martín": dict(centro=(473.7, 162.5), mira=337, cosas=[
        ("cantero-arbustos", -10.5, 1.4, 0, None), ("cantero-arbustos", -3, 1.4, 0, None), ("cantero-arbustos", 6, 1.4, 0, None), ("banco", 1.5, 1.3, 0, None),
    ]),
    "836846970, San Martín": dict(centro=(504.0, 175.05), mira=337, cosas=[
        ("bandera-colgante", -2.2, 0.05, 0, dict(con="lisa", color="#2f5f9e", base=3.2, alto=2)), ("piedra", 4.3, 2.4, 30, None), ("cantero-pasto", 0, 2.5, 0, dict(largo=3)),
    ]),
    "BBVA, sobre la avenida": dict(centro=(537.1, 189.2), mira=337, cosas=[("ligustro", 0, .9, 0, dict(largo=5))]),
    "La Vieja Aldea, la puerta": dict(centro=(322.05, 96.35), mira=28, cosas=[("conejo", 2.1, 1.0, -10, None)]),
    "La Vieja Aldea, sobre la avenida": dict(centro=(308.05, 92.35), mira=337, cosas=[
        *[("jardinera-pared", s, 1.1, 0, dict(largo=1.6, base=3.3)) for s in (-9, -3, 3, 9)],
        ("maceton", -6, 1.3, 0, None), ("maceton", 0, 1.3, 0, None), ("maceton", 6, 1.3, 0, None),
    ]),
    "La Vieja Aldea, sobre Belgrano": dict(centro=(327.4, 87.05), mira=68, cosas=[
        *[("jardinera-pared", s, 1.1, 0, dict(largo=1.6, base=3.3)) for s in (-5.5, 0, 5.5)], ("banco", 2.6, 1.4, 0, None),
    ]),
    "815953944, sobre Belgrano": dict(centro=(346.05, 92.05), mira=249, cosas=[
        ("bandera-pared", 9, 0.05, 0, dict(base=3.1)),
    ]),
    "Mamuschka, sobre Belgrano": dict(centro=(312.0, 123.65), mira=67, cosas=[
        ("cantero-rosas", 6.6, .8, 0, dict(largo=2.6)),
        *[("reja-cantero", s, .8, 0, dict(color="#c4302a", largo=2.8, ancho=.8, alto=.42)) for s in (6.6,)],
        ("banco", 2.6, .5, 0, None),
    ]),
    "Riche Patagonia, sobre la avenida": dict(centro=(233.7, 61.15), mira=337, cosas=[
        ("cantero-madera", -3.2, 1.35, 0, dict(largo=2.8)), ("cantero-madera", 3.2, 1.35, 0, dict(largo=2.8)), ("banco", 0, .5, 0, None),
    ]),
    "Riche Patagonia, sobre Drury": dict(centro=(229.95, 50.0), mira=247, cosas=[
        ("cantero-madera", -2.6, 3.3, 0, dict(largo=2.8)), ("cantero-madera", 1.4, 3.3, 0, dict(largo=2.8)),
    ]),
    "Riche Patagonia, la puerta": dict(centro=(228.55, 56.8), mira=281, cosas=[("farol-pared", -2.3, 0.05, 0, None), ("farol-pared", 2.3, 0.05, 0, None)]),
    "Tío Paco, sobre la avenida": dict(centro=(202.85, 48.1), mira=337, cosas=[
        *[("poste-galeria", s, 1.0, 0, None) for s in (-4.6, -1.55, 1.55, 4.6)], *[("jardinera-pared", s, 1.1, 0, dict(con="hojas", base=3.25, largo=1.2)) for s in (-3.1, 0, 3.1)],
        ("mesa-bar", -3.1, 1.25, 0, None), ("mesa-bar", 3.1, 1.25, 0, None),      # la vereda tiene 2,3 m; sobre Drury, nada
    ]),
    "Tío Paco, la puerta": dict(centro=(209.9, 49.55), mira=14, cosas=[
        ("poste-galeria", 2.1, 1.0, 0, None), ("astas", 0, 0.56, 0, dict(base=5.75)),
        ("bolardo", 1.5, 1.3, 0, None),      # del otro lado la pared da casi al asfalto
    ]),
    "Registro Civil, sobre la avenida": dict(centro=(190.6, 64.7), mira=157, cosas=[("cartelera", 2.6, 2.4, 0, None)]),
    "Turismo, sobre la avenida": dict(centro=(154.5, 51.7), mira=158, cosas=[
        ("murete", 3.2, 2.7, 0, dict(largo=9)),
        ("cantero-arbustos", -0.2, 1.9, 0, None),
        ("cantero-arbustos", 2, 1.9, 0, None),
        ("cantero-arbustos", 4.2, 1.9, 0, None),
        ("cantero-arbustos", 6.4, 1.9, 0, None),
        ("murete", -7.4, 2.7, 0, dict(largo=1.6)),
    ]),
    "Turismo, sobre Rosas": dict(centro=(145.5, 51.9), mira=248, cosas=[
        ("murete", 0, 2.7, 0, dict(largo=6)),
        ("cantero-arbustos", -2, 1.9, 0, None),
        ("cantero-arbustos", 0.2, 1.9, 0, None),
        ("cantero-arbustos", 2.4, 1.9, 0, None),
    ]),
    "Artesanías Neuquinas": dict(centro=(145.2, 63.1), mira=248, cosas=[
        ("busto", -4.3, 4.2, 0, None), ("cartel-tallado", 1.1, 4.4, 0, dict(texto="Artesanías|Neuquinas")), ("ligustro", 5.6, 3.8, 0, dict(largo=3.6)),
    ]),
    "775 San Martín": dict(centro=(167.1, 56.7), mira=158, cosas=[
        ("murete", 0.3, 3.2, 0, dict(largo=8.4, alto=.8)), ("ligustro", 0, 2.75, 0, dict(largo=7.6, alto=1.05)),
        ("cantero-arbustos", -0.8, 2.3, 0, None),
        ("cantero-arbustos", 1.4, 2.3, 0, None),
        ("cantero-arbustos", 3.6, 2.3, 0, None),
        ("cartel-madera", -2.2, 4.6, 0, dict(color="#8a5a33", ancho=1.1, alto=0.7, base=0.7)),
        ("cartelera", 7.6, 3.4, 0, None),
    ]),
    "Farmacia Lácar": dict(centro=(170.1, 34.6), mira=338, cosas=[
        ("cantero-arbustos", -5.2, 1.6, 0, None),
    ]),
    "815953965, Pérez": dict(centro=(102.3, -12.7), mira=67, cosas=[
        ("cantero-arbustos", 3.5, 1.3, 0, None),
        ("cantero-arbustos", 5.7, 1.3, 0, None),
        ("cantero-arbustos", -3, 1.3, 0, None),
        ("cantero-arbustos", -5.2, 1.3, 0, None),
        ("piedra", 8.6, 1.8, 20, None), ("parada", 1, 4.6, 0, None), ("parada", 7.5, 4.6, 0, None),
    ]),
    "815953961, Pérez": dict(centro=(126.6, -14.2), mira=248, cosas=[
        ("cantero-arbustos", -16, 1.6, 0, None),
        ("cantero-arbustos", -10, 1.6, 0, None),
        ("cantero-arbustos", -4, 1.6, 0, None),
        ("cantero-arbustos", 3, 1.6, 0, None),
        ("maceton", -21.5, 1.9, 0, dict(color="#e9e6de", ancho=0.8)),
    ]),
    "836631011, San Martín y Mariano Moreno": dict(centro=(-23.8, -26.15), mira=102, cosas=[
        ("cantero-madera", 1.6, .75, 0, dict(largo=2.6)), ("cartel-madera", -3.4, 3.2, 20, dict(color="#a8733f", ancho=0.8, alto=1.7, base=0.5)),
        ("cartel-madera", 4.6, 3.4, -20, dict(color="#a8733f", ancho=0.8, alto=1.7, base=0.5)),
    ]),
    "Galería de 578 San Martín": dict(centro=(-45.25, -58.8), mira=338, cosas=[
        ("pergola", 0, -1.3, 0, dict(ancho=5.0, alto=5.2, hondo=2.6)),
        ("banco", -3.6, -1.5, 90, None), ("banco", 3.6, -1.5, -90, None), ("cartel-madera", -3.2, 2.4, 0, dict(color="#2b2826", ancho=0.7, alto=1.3, base=0.4)),
    ]),
    "Dublin, San Martín y Mariano Moreno": dict(centro=(-14.81, -52.40), mira=22.4, cosas=[
        ("mesa-sombrilla", -3.1, 4.0, 8, None), ("mesa-sombrilla", 3.1, 4.0, -6, None),
        ("mesa-bar", -2.8, 1.5, 0, OSCURA), ("mesa-bar", 2.8, 1.5, 0, None), ("mesa-sombrilla", -5.6, 1.7, 4, None), ("mesa-bar", 5.6, 1.7, -4, OSCURA),
        ("cantero-madera", -3.0, 5.8, 0, dict(largo=3.2)), ("cantero-madera", 3.0, 5.8, 0, dict(largo=3.2)),
        ("barril", -2.8, 9.0, 0, None), ("barril-flores", 3.5, 9.2, 0, None), ("barril-flores", -3.95, 8.4, 0, None),
        ("pizarra", -5.3, 5.3, -12, None), ("pizarra-blanca", 5.3, 5.2, 12, None),
        ("cartel-madera", -7.5, 1.5, 0, dict(color="#a8733f", ancho=0.9, alto=0.5, base=0.4)), ("cartel-madera", 7.5, 1.5, 0, dict(color="#a8733f", ancho=0.9, alto=0.5, base=0.4)),
        ("farola", 5.1, 8.3, -45, None),                             # la de brazo curvo, a la derecha de la esquina
        ("parada", -4.45, 7.8, 45, None),                            # y la parada, a la izquierda, sobre Moreno
    ]),
}
