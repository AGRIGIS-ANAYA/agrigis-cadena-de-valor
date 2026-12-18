# AGRIGIS – Dónde está todo y qué falta (11-12-2026)

## Dónde se guardan tus archivos y datos

| Qué | Dónde |
|---|---|
| Código de la app (versión única) | PC: `Escritorio\AGRIGIS_Cadena_Valor_repo` |
| Copia del código e historial de cambios | GitHub: github.com/AGRIGIS-ANAYA/agrigis-cadena-de-valor |
| App publicada (usuario y dueño) | https://agrigis-anaya.github.io/agrigis-cadena-de-valor/ |
| Registros de campo, perfiles, configuración | Supabase (proyecto `ldsencyeydodpgtmddji`), tablas `agrigis_kv`, `agrigis_perfiles`, `agrigis_field_overrides`, `agrigis_instituciones`, `agrigis_settings` |
| Fotos y agromapas | Supabase Storage, bucket `fotos` (carpetas por predio: `fundo_anaya/...`) |
| Datos del panel (predios, unidades, primario, transformación, papelera) | Supabase `agrigis_kv`, claves `agrigis_predios_master` y `agrigis_admin_*` |
| Copia local en cada equipo (funciona sin señal) | Memoria del navegador o de la app instalada |
| Firma de Google Play | PC: `Escritorio\AGRIGIS_FIRMA_PLAY_STORE` (copiar también a USB o Drive) |
| Respaldo de lo eliminado en la limpieza | PC: `Escritorio\AGRIGIS_RESPALDO_LIMPIEZA_20261210.zip` |
| Respaldos de archivos antes de los cambios | Repositorio: `BACKUPS\20261210_auditoria\` (no se sube a GitHub) |
| SQL ejecutados y de diagnóstico | Repositorio: `database\` |
| Informes técnicos | Repositorio: `docs\` |

## Pendientes (por prioridad)

1. **Seguridad:** desactivar el registro público en Supabase y que las cuentas solo se creen desde *Administración → Usuarios* (requiere una función en el servidor de Supabase).
2. **Estructura de datos para MTC VRAEM:** normalizar productor, predio, parcela y lote con códigos únicos, y crear una salida de datos (API o exportación) para que MTC VRAEM la consuma. Primero se presenta el plan; luego se cambia la base de datos.
3. **Roles y licencias / planes Free y Pro:** falta definir las reglas comerciales. Las tablas `roles` y `licencias` existen, pero están vacías y no tienen permisos configurados.
4. **Recuperación de contraseña** desde la pantalla de inicio de sesión.
5. **Privacidad de fotos y mapas:** hoy son públicos con el enlace. Evaluar si se pasan a privado.
6. **SENAMHI dentro de la app:** para mostrar los datos de estación (no solo el gráfico incrustado) se necesita un convenio o acceso formal con SENAMHI DZ-12.
7. **Portada:** agregar más contenido informativo (fuente de información).
8. **Probar** la subida real de un agromapa gigante en teselas desde la PC.

## Hecho en esta etapa (10 y 11-12-2026)

- Auditoría completa. Se unificó la capa de datos del panel y se corrigieron predios, campos, transformación y la PWA.
- Limpieza de versiones antiguas, con respaldo en ZIP. Ahora hay una sola versión.
- Supabase reactivado. Diagnóstico de seguridad y protección `is_admin` aplicada.
- App única (usuario y dueño) con menú por íconos, gestos de deslizar y usuario abajo.
- Portada pública con foto y "AGRIGIS Consultores & Constructores S.A.C.".
- Pantalla *Usuarios y accesos* con registro de usuarios y envío de datos por WhatsApp.
- AgriQuest solo con datos oficiales de SENAMHI (estación PICHARI incrustada).
- Agromapa en alta resolución: teselas tipo Google Maps, zoom y pantalla completa.
- Instalación como app con el ícono original y actualización automática.
