-- AGRIGIS · Publicaciones compartidas (anuncios, tiendas, enlaces de instituciones, proyectos municipales)
-- Todos los usuarios con sesión pueden LEER; solo administradores (agrigis_perfiles.is_admin) pueden publicar o editar.
-- No hay borrado físico: se oculta con activo = false.
create table if not exists public.agrigis_publicaciones (
  id          bigint generated always as identity primary key,
  tipo        text not null check (tipo in ('anuncio','tienda','enlace_inst','proyecto_muni')),
  ref         text,
  distrito    text,
  titulo      text not null,
  texto       text,
  foto_url    text,
  enlace      text,
  facebook    text,
  telefono    text,
  activo      boolean not null default true,
  creado_por  uuid default auth.uid() references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists agrigis_pub_tipo_idx on public.agrigis_publicaciones (tipo, created_at desc);
alter table public.agrigis_publicaciones enable row level security;

drop policy if exists pub_leer on public.agrigis_publicaciones;
create policy pub_leer on public.agrigis_publicaciones for select to authenticated
  using (activo or exists (select 1 from public.agrigis_perfiles p where p.user_id = auth.uid() and p.is_admin));

drop policy if exists pub_admin_insert on public.agrigis_publicaciones;
create policy pub_admin_insert on public.agrigis_publicaciones for insert to authenticated
  with check (exists (select 1 from public.agrigis_perfiles p where p.user_id = auth.uid() and p.is_admin));

drop policy if exists pub_admin_update on public.agrigis_publicaciones;
create policy pub_admin_update on public.agrigis_publicaciones for update to authenticated
  using (exists (select 1 from public.agrigis_perfiles p where p.user_id = auth.uid() and p.is_admin))
  with check (exists (select 1 from public.agrigis_perfiles p where p.user_id = auth.uid() and p.is_admin));
