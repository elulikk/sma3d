# Texturas de las veredas

Cada lado de cada manzana es una vereda con nombre propio, por ejemplo `belgrano-entre-roca-y-drury-norte`.
Parado arriba de una, la app muestra el nombre abajo a la izquierda, y la tecla C lo copia junto con las coordenadas.

Para cambiarle el piso a una:

1. Foto desde arriba, pareja y sin sombras, recortada para que se repita sin que se note. Va en `veredas/`.
2. En `veredas.json`, sumarla a `texturas` con los metros reales que abarca la foto de lado a lado.
3. En `veredas`, poner el nombre de la vereda y la textura que lleva. Las que no figuran usan `comun`.

```json
{
  "texturas": {
    "comun": { "archivo": "comun.jpg", "metros": 1.6 },
    "laja-municipalidad": { "archivo": "laja-municipalidad.jpg", "metros": 2 }
  },
  "veredas": {
    "belgrano-entre-roca-y-drury-norte": "laja-municipalidad"
  }
}
```

`npm run check` avisa si un nombre o un archivo está mal escrito.

# Edificios

Al mirar un edificio, la app muestra su nombre o número, y la tecla C lo copia. Para corregir uno, sumarlo a `edificios` en
`edificios.json` con lo que se quiera cambiar; lo demás sigue por reglas:

```json
"edificios": {
  "815953968": { "pisos": 2, "forma": "dos-aguas", "muro": "piedra", "planta_baja": "piedra", "color": "#ffffff", "techo": "tejuela", "color_techo": "#ffffff" }
}
```

- `forma`: `dos-aguas`, `faldones` o `plano`. `muro`: `madera`, `piedra` o `revoque`. `techo`: `chapa` o `tejuela`.
- `ultimo` y `color_ultimo`: material y color del último piso, si es distinto. `alero` (metros) y `pendiente` (0.3 = suave) ajustan el techo.
- `liso`: `true` le saca las ventanas comunes, para edificios con frente propio en `app/src/hitos.ts`.
- Después hay que correr `.venv\Scripts\python herramientas\6_edificios.py`.

Para cambiar una textura en todos lados, reemplazar su archivo en `edificios/`: abarca 3 m de ancho por 2,9 m de alto (un piso).
