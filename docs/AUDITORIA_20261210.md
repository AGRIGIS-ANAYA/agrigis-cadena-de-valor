# AGRIGIS – Cadena de Valor · Auditoría y avance · 2026-12-10

Responsable: Esteban Andres Anaya Leandro · Repositorio: AGRIGIS-ANAYA/agrigis-cadena-de-valor

## 1. Estado del repositorio

- Rama `master`. HEAD local = `origin/master` = `5248174` (28/07/2026). No hay commits nuevos desde entonces.
- **Archivos sin versionar (no están en GitHub):** `src/` completo, `PARCHES/`, `BACKUP_index_20260729_102916.html` y las carpetas `docs/`, `DOCUMENTACION/`, `database/`, `BACKUPS/` y `assets/`. Git solo versiona los archivos de la raíz.
- **Consecuencia:** `admin.html` publicado carga `src/admin/*.js` y `src/core/*.js`, que no existen en GitHub. **El panel de administración publicado en GitHub Pages no funciona.**
- `BACKUP_index_20260729_102916.html` es idéntico a `index.html`.
- Carpetas vacías: `src/agriquest`, `src/agritec`, `src/auditoria`, `src/backup`, `src/certificaciones`, `src/config`, `src/entidades`, `src/finca`, `src/ia`, `src/licencias`, `src/offline`, `src/transformacion`, `src/usuarios`, `assets`, `database`, `docs`, `DOCUMENTACION`, `BACKUPS`.
- Archivos vacíos (0 bytes): `src/core/audit_manager.js`, `backup_manager.js`, `recycle_bin.js` y `storage_manager.js`, además de `src/admin/agrigis_database_core.js`.

## 2. Parches (PARCHES/01…06)

Son el `<script>` de `index.html` dividido en 6 partes: `01_base`, `02_datos`, `03_registros_excel`, `04_formularios`, `05_agromapa_documentos` y `06_voz_agriquest`. Se compararon línea por línea con el `index.html` actual: **las 6 partes están implementadas**. Las únicas diferencias son caracteres dañados por la codificación (—, ←, emojis). `06_voz_agriquest` contiene el respaldo/restauración JSON, el asistente por voz (Web Speech API, `es-PE`) con ejemplos por área, y AgriQuest.

## 3. Los tres sistemas de acceso a datos (antes)

| # | Sistema | Dónde guarda | Quién lo usaba |
|---|---------|--------------|----------------|
| 1 | App de campo (`index.html`): envoltorio de `localStorage.setItem` → `syncPush` | `agrigis_kv`, una fila por (user_id, data_key) | Toda la app de campo |
| 2 | `src/core/database.js` (`DB`) + `src/admin/entities.js` | `agrigis_kv` y otras tablas (lectura de todos los usuarios) | predios.js, users.js, roles.js, licenses.js y dashboard.js |
| 3 | `src/core/agrigis_database_core.js` (`AGRIGIS_DB`) | **Solo en el `localStorage` del navegador del admin** | campos.js, primario.js, transformacion.js y productos_terminados.js |

### Defectos críticos encontrados

1. **predios.js "migrado" escribía en la clave equivocada.** En la app de campo, `agrigis_predios` es la lista de nombres de predios de cada agricultor (`["FUNDO ANAYA"]`). El panel la leía y sobrescribía con objetos en la fila del último agricultor devuelto. Eso podía dañar el selector de predio de ese agricultor. Además, un predio nuevo sin fila previa se insertaba sin `user_id`.
2. **"Configurar campos" estaba anulado.** `admin.html` define `renderCampos` (configuración global de formularios en `agrigis_field_overrides` e instituciones en `agrigis_instituciones`). `src/admin/campos.js`, cargado después, definía otra función `renderCampos` (unidades productivas) que la reemplazaba.
3. Campos, Producción Primaria, Transformación y Productos terminados solo existían en el navegador del admin: no se sincronizaban y se perdían al cambiar de equipo o borrar el caché.
4. Campos no encontraba su predio: los ids de predio son texto y se comparaban como número.
5. Transformación descontaba el lote dos veces al editar, validaba la cantidad producida en lugar de la materia prima y duplicaba el producto terminado.
6. Eliminar significaba borrar definitivamente, aunque el mensaje decía "enviar a papelera".
7. `Entities.campos` leía la configuración del formulario de suelo (`agrigis_global_fields_campo_suelo`), no los campos.
8. PWA: el service worker nunca se registraba y, además, fallaba al instalarse (precargaba `ToDo-replace-this-name.html`, que no existe). `manifest.json` usaba `start_url: "/index.html"`, ruta que no existe en GitHub Pages (subcarpeta), y declaraba el icono de 192 px como de 512 px.
9. Riesgo de carrera en `admin.html`: con la sesión guardada, el panel podía intentar dibujarse antes de que cargaran los módulos `src/admin/`.

## 4. Arquitectura definitiva (v2)

- **App de campo (`index.html`)**: se mantiene igual (sistema 1). Cada agricultor o técnico sincroniza sus propias claves en `agrigis_kv`.
- **Panel admin**: una sola capa, `src/core/agrigis_database_core.js`. `AGRIGIS_DB` es un caché local (funciona sin conexión) sincronizado con `agrigis_kv` bajo claves propias del admin (fila con su `user_id`, `predio = "ADMIN"`):

| Colección | data_key |
|-----------|----------|
| predios | `agrigis_predios_master` |
| campos (unidades productivas) | `agrigis_admin_campos` |
| primario | `agrigis_admin_primario` |
| transformacion | `agrigis_admin_transformacion` |
| productosTerminados | `agrigis_admin_productos_terminados` |
| papelera | `agrigis_admin_papelera` |

- `DB`/`Entities` quedan para lecturas globales (perfiles, roles, licencias y dashboard). `Entities` ahora lee el maestro de predios y las unidades productivas.
- **Nunca se escriben filas de agricultores** desde el panel.

### Migración (automática al entrar al panel, sin borrar nada)

1. Si una clave del admin no existe en Supabase pero hay datos en el `localStorage` del navegador, se suben.
2. Predios: los objetos que el `predios.js` anterior dejó dentro de filas `agrigis_predios` se copian (sin duplicar) a `agrigis_predios_master`. **Las filas originales no se tocan.** Las filas dañadas se listan en la consola (`AGRIGIS_INFORME_DATOS`) para repararlas con autorización.
3. A los lotes antiguos sin `disponible` se les asigna `disponible = cantidad`.

## 5. Archivos modificados (respaldo en `BACKUPS/20261210_auditoria/`)

| Archivo | Cambio |
|---------|--------|
| `src/core/agrigis_database_core.js` | Reescrito: sincronización con Supabase, migración, papelera |
| `src/admin/predios.js` | Usa el maestro; ya no escribe `agrigis_predios`; escapa HTML; elimina a papelera |
| `src/admin/campos.js` | `renderCampos` → `renderUnidadesProductivas`; ids de texto; papelera; predio preseleccionado al editar |
| `src/admin/primario.js` | Compara ids como texto; papelera |
| `src/admin/transformacion.js` | Descuenta materia prima; no descuenta doble al editar; producto terminado sin duplicar; papelera |
| `src/admin/entities.js` | Lee `agrigis_predios_master` y `agrigis_admin_campos` |
| `src/admin/papelera.js` | **Nuevo**: pestaña Papelera con restauración |
| `admin.html` | Pestañas "Unidades productivas" y "Papelera"; `hidratarDB` al entrar; espera a que carguen los módulos |
| `index.html` | Solo se añade el registro del service worker (al final) |
| `service-worker.js` | Reescrito: rutas relativas, caché del shell y de las CDN; sin caché de Supabase ni de teselas |
| `manifest.json` | `start_url` y `scope` relativos; icono declarado correctamente |
| `database/diagnostico_supabase_20261210.sql` | **Nuevo**: diagnóstico de solo lectura |

No se modificaron tablas, políticas ni datos de Supabase.

## 6. Pruebas realizadas

Las pruebas se hicieron con un navegador y un Supabase simulados (Node + vm), cargando los módulos en el mismo orden que `admin.html`. **22/22 superadas**:

- Migración desde localStorage y desde las filas legado; las filas de agricultores quedan intactas antes y después.
- Crear y editar predios (incluido uno legado sin duplicar) y escape de HTML.
- Una unidad productiva antigua enlaza con su predio; crear una unidad nueva; "Configurar campos" ya no se sobrescribe.
- Transformación: descuento correcto, edición sin doble descuento, rechazo de excesos y producto terminado único.
- Eliminar y restaurar desde la papelera.
- Un segundo equipo sin caché descarga todo desde Supabase.
- `Entities.cargar` lee las claves nuevas.
- Sintaxis válida en todos los `<script>` de `admin.html` e `index.html`.

**Pendiente:** prueba real en el navegador contra Supabase después de publicar.

## 7. Matriz de funcionalidades

| Funcionalidad | Estado |
|---------------|--------|
| App de campo BPA (Finca, Primario, Transformación, AgriTec) | Implementada (por verificar en producción) |
| Login con correo y contraseña (Supabase Auth) | Implementada |
| Invitación de usuarios | Solo desde el panel de Supabase; no hay flujo en la app |
| Recuperación de contraseña | Pendiente (no existe) |
| Sincronización bidireccional campo ↔ Supabase | Implementada (último guardado gana; sin resolución de conflictos) |
| AgriQuest: mapa, GPS, dibujo y edición de polígonos con vértices arrastrables, waypoints | Implementada |
| Clima | Open-Meteo (pronóstico por coordenadas). **Integración con estación propia: pendiente** (requiere marca/API de la estación) |
| Voz (registro por voz y ayuda) | Implementada (Web Speech API; depende del navegador, mejor en Chrome Android) |
| Fotos en Supabase Storage (bucket `fotos`) | Implementada; política del bucket por verificar (`getPublicUrl` sugiere bucket público) |
| Respaldo y restauración JSON (app de campo) | Implementada |
| Panel admin: resumen, AgriTec, módulos, AgriQuest, configurar campos, cumplimiento, Excel | Implementado (inline en `admin.html`) |
| Panel admin: predios, unidades productivas, primario, transformación, productos terminados | Corregido v2 (sincronizado) |
| Papelera (admin) | Implementada v2 |
| Usuarios, roles y licencias (`users.js`, `roles.js`, `licenses.js`) | Solo API, sin interfaz; tablas `agrigis_roles` y `agrigis_licencias` por verificar |
| **Planes Free/Pro** | **No implementados**: no hay ninguna referencia en el código |
| Auditoría, backup y storage managers (`src/core`) | Diseñados, vacíos (0 bytes) |
| PWA | Corregida v2 (pendiente un icono real de 512 px) |
| Sensores, drones, IA, estadísticas avanzadas | Futuras |
| `netlify.toml` | Plantilla de ejemplo; el despliegue vigente es GitHub Pages |

## 8. Pendientes que requieren tu acción o autorización

1. **Versionar `src/` y `PARCHES/` y publicar** (comando en el chat). Sin esto, el admin publicado no funciona.
2. Ejecutar `database/diagnostico_supabase_20261210.sql` y compartir el resultado para auditar RLS, Storage y el esquema real.
3. Reparar las filas `agrigis_predios` dañadas (si el bloque 5 devuelve filas): es una modificación de datos de agricultores y requiere autorización.
4. Definir las reglas de los planes Free/Pro (límites, precio y qué se bloquea). Es una decisión comercial.
5. Estación meteorológica: indicar marca y modelo, y si tiene API (WeatherLink, Ecowitt, etc.).
6. Icono de 512×512 px para la PWA.
