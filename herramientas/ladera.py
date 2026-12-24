"""Edificios en ladera: a qué altura va la planta baja para que la loma no se los coma ni queden como torres."""

HUNDIDO = .8      # metros de loma sobre el piso medio a partir de los cuales se mueve; con menos, no cambia nada
BASAMENTO = 4     # lo más que se quiere ver por debajo del piso, del lado de abajo

def nivel(medio, bajo, arriba, alero_sobre_piso, frente=None):
    """medio, bajo y arriba: terreno medio, más bajo y más alto del contorno. frente: el más alto de los lados
    con locales o galería, para no dejar la vidriera en el aire. Devuelve la altura del piso."""
    piso = medio + .15
    if arriba - piso > HUNDIDO:       # el desnivel se reparte: el lado de arriba se hunde lo que haga falta
        piso = min(frente + .15 if frente is not None else arriba - .4, bajo + BASAMENTO)
    return max(piso, arriba + 1 - alero_sobre_piso)      # el alero, siempre por encima de la loma
