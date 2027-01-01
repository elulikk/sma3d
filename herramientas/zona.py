"""Zona y proyección compartidas por todos los scripts de datos.

Mundo local en metros, con origen en la plaza San Martín: x = este, y = norte
(en three.js, z = -y). Si cambia la zona, hay que volver a correr todo.
"""
from pathlib import Path
from pyproj import CRS, Transformer

RAIZ = Path(__file__).resolve().parent.parent
CRUDO = RAIZ / "datos" / "crudo"
SALIDA = RAIZ / "app" / "public" / "datos"
CRUDO.mkdir(parents=True, exist_ok=True)
SALIDA.mkdir(parents=True, exist_ok=True)

LAT0, LON0 = -40.1575, -71.3535
X0, X1, Y0, Y1 = -11000, 13000, -15000, 9000  # 24 x 24 km
LOCAL = CRS.from_proj4(f"+proj=tmerc +lat_0={LAT0} +lon_0={LON0} +k=1 +datum=WGS84 +units=m")
A_LOCAL = Transformer.from_crs("EPSG:4326", LOCAL, always_xy=True)
A_GEO = Transformer.from_crs(LOCAL, "EPSG:4326", always_xy=True)


def caja_geo(margen=300):
    return A_GEO.transform_bounds(X0 - margen, Y0 - margen, X1 + margen, Y1 + margen)

# Dónde hay detalle (edificios, manzanas, veredas): círculos de (este, norte) y metros a la redonda.
PLAZA = (81, 72)
ALTOS_DEL_SOL = (1077, 904)     # nodo 7262662574 de OpenStreetMap; el límite del barrio no está mapeado, los 500 m son un supuesto
DETALLE = [(PLAZA, 1000), (ALTOS_DEL_SOL, 500)]

# Plaza Sarmiento, por una foto de calle de mayo de 2026: maitenes tupidos en el borde (la especie es a ojo), coníferas altas adentro,
# poco pasto y, en la esquina de San Martín y Elordi, dos canteros redondos de piedra al pie de los árboles.
SARMIENTO = 1339880962          # way de OpenStreetMap
CANTEROS = [(440.5, 180.5), (452.5, 173.5)]     # hay un maitén en el medio de cada uno

# Dársenas: el cordón se mete en la vereda por unos metros y queda como un tercer carril. Por captura de calle (parada de taxi de la plaza Sarmiento, sobre
# Elordi frente a Pampero): el largo y los 2,5 m de hondo son estimados. Los cuatro puntos del borde nuevo y, detrás, dos en la calzada.
DARSENAS = [[(428.19, 194.09), (430.86, 195.23), (432.19, 198.51), (421.64, 223.36), (418.36, 224.68), (415.69, 223.55)]]

# Arboledas cerradas que el mapa de copas no trae (son de después de sus fotos), por fotos de calle de mayo de 2026. Dónde está cada tronco es supuesto.
# Parques Nacionales: toda la franja sobre la avenida, desde Mariano Moreno hasta Emilio Frei.
ARBOLEDAS = [[(1, -21), (57, 5), (46, 33), (30, 26), (-9, 6)],
             # centro de la manzana de MAG; posición estimada a ojo
             [(425.4, 356.2), (443.7, 364.3), (451.4, 345.9), (433.1, 337.8)]]
# terrenos de tierra (estacionamientos sin pavimento): sin pasto ni árboles; contorno estimado a ojo
TIERRA_SUELTA = [[(445.0, 363.8), (467.9, 373.9), (475.3, 356.4), (452.3, 346.3)]]
# la playa de la terminal de ómnibus (app/src/terminal.ts): tampoco lleva pasto ni árboles
TIERRA_SUELTA += [[[-368.8,-329.4],[-387.9,-338.0],[-368.8,-328.4]],[[-368.8,-401.0],[-395.0,-342.0],[-394.0,-341.0],[-388.5,-338.3],[-389.6,-340.5],[-389.8,-343.2],[-386.7,-351.2],[-384.9,-352.5],[-382.8,-352.7],[-379.6,-351.1],[-381.6,-346.5],[-380.9,-344.3],[-379.0,-342.7],[-368.8,-338.1],[-368.8,-353.9],[-378.6,-358.6],[-380.7,-360.5],[-381.5,-362.6],[-381.4,-364.4],[-375.5,-377.6],[-373.9,-380.2],[-372.2,-381.7],[-370.4,-383.0],[-368.8,-383.1]],[[-306.5,-423.7],[-346.0,-441.0],[-352.0,-440.0],[-368.8,-401.0],[-368.8,-383.1],[-367.7,-383.2],[-357.4,-378.9],[-355.7,-377.2],[-355.1,-374.9],[-355.4,-372.6],[-356.7,-369.3],[-356.3,-369.0],[-363.9,-352.0],[-368.8,-353.9],[-368.8,-338.1],[-357.0,-332.5],[-360.0,-325.5],[-368.8,-329.4],[-368.8,-328.4],[-362.0,-325.0],[-338.0,-315.0],[-328.0,-313.0],[-314.0,-340.0],[-306.5,-353.3],[-306.5,-406.2],[-339.2,-420.1],[-342.0,-419.9],[-344.5,-418.3],[-346.0,-415.9],[-357.5,-389.5],[-363.4,-391.5],[-365.0,-392.9],[-365.9,-395.5],[-365.4,-398.5],[-351.4,-431.4],[-349.7,-433.4],[-347.2,-434.6],[-344.6,-434.4],[-306.5,-418.3]],[[-305.0,-356.0],[-295.0,-364.0],[-272.0,-372.0],[-252.0,-384.0],[-255.0,-390.0],[-272.0,-380.0],[-281.0,-382.0],[-283.0,-390.0],[-270.0,-411.0],[-280.0,-412.0],[-306.5,-423.7],[-306.5,-418.3],[-283.4,-408.3],[-287.3,-398.0],[-306.5,-406.2],[-306.5,-353.3]]]
CONIFERA_ESQUINA = (2.5, -14.5)     # la conífera grande de la esquina con Moreno

# Arroyos con cauce hundido, agua y rocas (12_arroyo.py): caminos de OpenStreetMap, aguas abajo
CAUCES = {"Arroyo Pocahullo": (1352238630, 1351462896), "Arroyo Trabunco": (297983058, 1351746979), "Arroyo Calbuco": (1352238641, 778168958)}


MAS_HONDO = {"Arroyo Calbuco": .5}      # metros: corre bien por debajo de las calles (fotos del usuario, 25/12/2026)
# De orilla a orilla donde OpenStreetMap trae solo la linea: (este, metros). El puente de Amancay mide unos 18 m en la foto del usuario
ANCHO_VISTO_ARROYO = {"Arroyo Calbuco": [(1050, 9), (1140, 14), (1250, 18), (1610, 18), (1660, 9), (1800, 7)]}
# Isletas y separador del cruce de San Martín, Curruhuinca y Koessler: caminos de OpenStreetMap (jardines y un cordón doble)
ISLETAS, SEPARADOR = (1351039967, 1351039968), 1351039966
# Veredas a mano donde las calles no cierran una manzana: nombre -> (cordón, por dónde cierra el lote atrás, ancho, radio de la esquina).
# El cordón va a 3,4 m del eje de Koessler y a 6 m del de Curruhuinca; lo demás, estimado por fotos de calle.
ACERAS = {
    "koessler-esquina-curruhuinca-norte": ([(860.6, 412), (881.7, 356.9), (885.8, 358.0), (920.7, 364.6), (945, 369.2)], [(940, 400), (868, 425)], 7.6, 6.0),
    "koessler-esquina-curruhuinca-sur": ([(893.4, 334.6), (892.5, 338), (892.4, 342.2), (895.9, 343.8), (900, 345.9)], [(903.5, 338), (900, 334)], 2.0, 2.5),
    "curruhuinca-al-lado-de-la-estacion": ([(897.4, 324.0), (904.9, 306.0), (909.9, 294.4)], [(920, 298), (908, 328)], 2.6, 1.0),
    # Mascardi, Héroes de Malvinas y el callejón Altos de Curruhuinca, al salir del puente: explanada de hormigón, no una rotonda. Cordones por satélite y foto de calle (5/2026)
    "mascardi-entre-malvinas-y-roca-este": ([(535, 604.1), (521.8, 598.7), (513.6, 614.5), (510.8, 620.4), (507.0, 641.0), (508.2, 644.9), (513, 644.3), (519, 643.4)], [(524, 638), (522, 618), (538, 610)], 2.2, 2.0),
    "mascardi-esquina-altos-de-curruhuinca": ([(495.5, 673), (499.6, 665.8), (502.2, 661.6), (508.5, 660.2), (515, 661.2), (521, 663.4)], [(518, 671), (504, 680)], 1.4, 1.2),
    "malvinas-esquina-altos-de-curruhuinca": ([(519.2, 657.2), (514.6, 655.6), (513.9, 651.7), (521, 650.9), (533, 650.4)], [(556, 660)], 1.2, 1.0),
}


# Caminos que faltan en OpenStreetMap, por fotos del usuario (25/12/2026): tipo, ancho, nombre, puntos, clase, puente
CAMINOS_PROPIOS = [
    [1, 3.2, "", [1586, 587, 1593.7, 589.6, 1603, 594.3, 1615, 600.5, 1628, 607.2, 1641.2, 613.9], "track", False],     # el paseo, que ahi es huella de autos
    [1, 4.4, "", [1603, 594.3, 1601.6, 587.5, 1599.6, 580.5, 1595.5, 573, 1586, 565.5], "track", False],               # la bifurcacion
]
# Ancho de calles de tierra visto en las mismas fotos: (nombre, tipo) -> metros
ANCHO_VISTO = {("El Bosque", 1): 5.2, ("Calbuco", 1): 5.2}
# Donde la foto satelital da arena o polvo y en la realidad es pasto: contorno, y cuanto se pinta
VERDES = [([(1395, 512), (1470, 517), (1562, 531), (1570, 505), (1606, 512), (1660, 515), (1668, 560), (1660, 600), (1640, 618), (1600, 608), (1560, 603), (1500, 602), (1440, 612), (1395, 625)], .85)]


def en_detalle(x, y, margen=0):
    return any((x - a) ** 2 + (y - b) ** 2 < (r + margen) ** 2 for (a, b), r in DETALLE)
