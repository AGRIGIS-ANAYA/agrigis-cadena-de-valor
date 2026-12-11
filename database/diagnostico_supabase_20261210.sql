-- =====================================================================
-- AGRIGIS · Diagnóstico de Supabase (SOLO LECTURA)  · 2026-12-10
-- Proyecto: ldsencyeydodpgtmddji
-- Ejecutar en: Supabase > SQL Editor. No modifica nada.
-- Copiar el resultado de cada bloque y pegarlo en el chat de AGRIGIS.
-- =====================================================================

-- 1) Tablas públicas y estado de RLS
select c.relname as tabla, c.relrowsecurity as rls_activo, c.relforcerowsecurity as rls_forzado
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by 1;

-- 2) Políticas RLS (public y storage)
select schemaname, tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname in ('public','storage')
order by schemaname, tablename, policyname;

-- 3) Columnas de las tablas AGRIGIS
select table_name, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name like 'agrigis_%'
order by table_name, ordinal_position;

-- 4) Restricciones únicas (la app usa upsert onConflict user_id,data_key)
select conrelid::regclass as tabla, conname, pg_get_constraintdef(oid) as definicion
from pg_constraint
where connamespace = 'public'::regnamespace and contype in ('u','p')
order by 1;

-- 5) Filas "agrigis_predios" posiblemente dañadas por el predios.js anterior
--    (deberían ser una lista de NOMBRES: ["FUNDO ANAYA"]; si contienen
--    objetos {...} el selector de predio del agricultor puede fallar)
select id, user_id, predio, updated_at, left(value::text, 300) as valor
from agrigis_kv
where data_key = 'agrigis_predios' and value::text like '%{%';

-- 6) Claves del panel administrador (nuevas, v2)
select user_id, data_key, updated_at, length(value::text) as bytes
from agrigis_kv
where data_key in ('agrigis_predios_master','agrigis_admin_campos','agrigis_admin_primario',
                   'agrigis_admin_transformacion','agrigis_admin_productos_terminados',
                   'agrigis_admin_papelera');

-- 7) Volumen por usuario/predio
select p.nombre, k.predio, count(*) as claves, max(k.updated_at) as ultima_actividad
from agrigis_kv k left join agrigis_perfiles p on p.user_id = k.user_id
group by p.nombre, k.predio
order by ultima_actividad desc nulls last;

-- 8) Perfiles y administradores
select user_id, nombre, predio, is_admin, institucion, proyecto
from agrigis_perfiles
order by is_admin desc, nombre;

-- 9) Storage: buckets (fotos) y si son públicos
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets;

-- 10) ¿Existen tablas de roles/licencias/planes que usa el admin?
select to_regclass('public.agrigis_roles')      as roles,
       to_regclass('public.agrigis_licencias')  as licencias,
       to_regclass('public.agrigis_settings')   as settings,
       to_regclass('public.agrigis_instituciones') as instituciones,
       to_regclass('public.agrigis_field_overrides') as field_overrides;
