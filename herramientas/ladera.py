"""Edificios en ladera: a qué altura va la planta baja para que la loma no se los coma."""

HUNDIDO = .8      # metros de loma sobre el piso medio a partir de los cuales se sube; con menos, no cambia nada

def nivel(medio, arriba, alero_sobre_piso, frente=None):
    """medio y arriba: terreno medio y más alto del contorno. frente: el más alto de los lados con locales o
    galería, que mandan para no dejar la vidriera en el aire. Devuelve la altura del piso."""
    piso = medio + .15
    if arriba - piso > HUNDIDO:
        piso = max(piso, frente + .15 if frente is not None else arriba - .4)
    return max(piso, arriba + 1 - alero_sobre_piso)      # el alero, siempre por encima de la loma
