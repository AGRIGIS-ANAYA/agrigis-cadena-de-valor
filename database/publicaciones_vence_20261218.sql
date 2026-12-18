-- AGRIGIS · Fecha de término de los anuncios (Novedades)
-- Agrega una columna opcional; no borra ni cambia datos existentes.
alter table public.agrigis_publicaciones add column if not exists vence date;
