# AgriQuest v40 – Sectores, catastro, mapas editables y ZEE (01-01-2027)

**Archivos**
- `src/agriquest/mapas.js` pantalla y sincronización · `src/agriquest/zee_motor.js` cálculo de la ZEE · `src/agriquest/lib/shp.min.js` lector de shapefile (shpjs 6.2, MIT).
- `datos/` capas ligeras (públicas): `sectores/`, `catastro/` (53 471 predios de 26 distritos, un archivo por distrito más un índice por código; sin titulares; MIDAGRI-SICAR vía GEO GPS Perú), `zee/` (30 temas de Pichari como imágenes de clases de 30 m).
- `database/mapas_zee_20270101.sql` tablas `agrigis_mapas`, `agrigis_mapa_elementos`, `agrigis_mapa_historial` con permisos por usuario e institución.
- `qgis_agrigis/complemento/agrigis_enlace.zip` complemento 1.4 (`mapas.py`): sincroniza en dos sentidos.

**Quién ve qué**: mapa privado = solo su dueño; de institución = solo sus miembros activos (tampoco el administrador, salvo que el responsable lo permita); «servicio» = instituciones elegidas; «vraem» = todos los usuarios.
Se activa por institución en Ajustes → módulos «Mapas» y «Hacer ZEE». Si el plan vence, se corta el acceso sin borrar nada.

**ZEE**: cada criterio vale de 0 a 4 por clase, con pesos; las reglas asignan producir, proteger, recuperar, tratamiento especial o urbano. Las reglas iniciales se ajustaron con la ZEE de Pichari. Fuera de Pichari no hay estudios de suelo: usa relieve, vías y áreas protegidas. Es una propuesta técnica, no una ZEE oficial.

**Publicar**: 1) ejecutar el SQL en Supabase, 2) `git push`. Si se publica antes del SQL, los mapas quedan en cada equipo y suben solos después.
**Volver a v39**: `git revert` del commit de la v40; las tablas nuevas no afectan a la v39.

## ZEE en equipo
`src/agriquest/zee_trabajo.js` · etapas `gabinete → campo → revision → aprobado` (columna `etapa`).
- Equipo = miembros de la institución (Instituciones → Técnicos). Coordinan responsable y supervisor; el técnico solo modifica las zonas que tiene en `props.asignado` y solo en la etapa de campo (lo exige la base: `agrigis_zee_guardia`).
- Las zonas grandes se cortan en bloques de trabajo; el reparto es por cercanía y carga pareja.
- Ficha de campo = punto con `props.zona_id`; fotos en `agrigis_mapa_fotos` (privadas, ~150 KB cada una).
- «Hacerla visible» crea una copia limpia para Sectores, sin técnicos, fichas ni fotos.
- `datos/limites/` límites distritales de todo el Perú (INEI) por región, para hacer ZEE fuera del VRAEM.

## Modelos de mapa
`src/agriquest/laminas.js` · 9 láminas (perimétrico, ubicación, temático, ZEE, pendientes, altitudes, predios, base, temas de Pichari) en A4/A3, horizontal o vertical, escala real en UTM. La vista previa y el PDF usan la misma función. Los datos del membrete y los logos se guardan en el equipo.
