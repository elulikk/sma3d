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
