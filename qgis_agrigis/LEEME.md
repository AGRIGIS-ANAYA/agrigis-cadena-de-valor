# QGIS ↔ AGRIGIS

En esta carpeta se guarda todo lo que pasa entre QGIS y la app. Todo se publica desde la carpeta de la app con el mismo `git push` de siempre.

| Carpeta / archivo | Contenido | ¿Se publica? |
|---|---|---|
| `complemento/agrigis_enlace.zip` | El complemento de QGIS | Sí |
| `capas.json` | Lista de capas que muestra la app, con su estilo. La escribe el complemento | Sí |
| `capas/` | Capas vectoriales enviadas desde QGIS (GeoJSON) | Sí |
| `teselas/` | Rásters, mapas y la vista de QGIS convertidos en teselas | Sí |
| `desde_app/` | Tus áreas traídas de la app y sus copias de seguridad | **No** (`.gitignore`) |

## Instalar el complemento (una sola vez)
1. En QGIS: **Complementos → Administrar e instalar complementos → Instalar a partir de ZIP**.
2. Elige `qgis_agrigis/complemento/agrigis_enlace.zip` y pulsa **Instalar complemento**.
3. Aparece el botón **AGRIGIS** en la barra de herramientas y en el menú **Web → AGRIGIS**.
4. La primera vez te pide la carpeta de la app. Elige `AGRIGIS_Cadena_Valor_repo`.

## Uso
- **Fondo satelital Esri + capas del VRAEM**: deja QGIS con el mismo fondo que la app, más los distritos y las áreas protegidas.
- **Enviar capas a la app**: marca las capas y pulsa Enviar.
  - Los vectores llevan su color, estilo por categorías o rangos, etiquetas y atributos. En la app, al tocar un elemento se ven sus datos.
  - Los rásters (mapas, ortofotos, DEM) se convierten en teselas.
  - La opción **Vista actual** publica el mapa tal como se ve en tu pantalla de QGIS.
  - Al terminar, el comando de `git push` queda copiado; pégalo en PowerShell.
- **Traer mis áreas de la app**: ingresa con el correo y la contraseña de la app (la contraseña no se guarda). Trae tus áreas, puntos y áreas de conservación para editarlas.
- **Devolver áreas editadas a la app**: sube tus cambios a tu cuenta. Antes guarda una copia de seguridad en `desde_app/respaldo/`. En el celular, vuelve a abrir la app para ver los cambios.
- **Quitar capas publicadas**: las oculta de la app sin borrar los archivos.

## Límites
- GitHub acepta archivos de hasta 100 MB. El complemento limita cada envío de teselas a unas 15 000 y baja el zoom máximo si hace falta.
- Lo que se publica en `capas/` y `teselas/` es público, igual que la app. No envíes datos personales de terceros.
