-- =====================================================================
-- AGRIGIS · Mapas editables, predios por catastro y ZEE (v40)  2027-01-01
-- Proyecto: ldsencyeydodpgtmddji
-- SOLO AGREGA tablas, funciones y políticas nuevas. No borra ni cambia
-- datos existentes. Se puede ejecutar más de una vez.
--
-- Quién ve qué:
--  · privado  : solo quien lo creó.
--  · org      : solo los miembros activos de esa organización
--               (ni otras instituciones ni el administrador).
--  · servicio : las organizaciones que el administrador elija.
--  · vraem    : todos los usuarios con sesión (solo lo publica el administrador).
--  · compartido_admin: el dueño puede permitir que AGRIGIS lo vea y lo lleve a su QGIS.
-- =====================================================================

create table if not exists public.agrigis_mapas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  tipo text not null default 'mapa' check (tipo in ('mapa','zee')),
  visibilidad text not null default 'privado' check (visibilidad in ('privado','org','servicio','vraem')),
  org_id uuid references public.agrigis_organizaciones(id) on delete cascade,
  orgs_permitidas uuid[] not null default '{}',
  compartido_admin boolean not null default false,
  sector text,                                   -- si reemplaza o agrega un sector del VRAEM
  config jsonb not null default '{}'::jsonb,     -- estilo, campos y criterios de la ZEE
  eliminado boolean not null default false,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  check ((visibilidad = 'org') = (org_id is not null))
);
-- Etapa de trabajo de una ZEE: gabinete → campo (técnicos) → revisión → aprobado (cerrada)
alter table public.agrigis_mapas add column if not exists etapa text not null default 'gabinete';
do $$ begin
  alter table public.agrigis_mapas add constraint agrigis_mapas_etapa_ck check (etapa in ('gabinete','campo','revision','aprobado'));
exception when duplicate_object then null; end $$;

create table if not exists public.agrigis_mapa_elementos (
  id uuid primary key default gen_random_uuid(),
  mapa_id uuid not null references public.agrigis_mapas(id) on delete cascade,
  geom jsonb not null,                           -- GeoJSON WGS84
  props jsonb not null default '{}'::jsonb,
  origen text not null default 'app',            -- app | qgis | catastro | archivo | zee
  eliminado boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(geom) = 'object' and geom ? 'type' and geom ? 'coordinates')
);
create index if not exists agr_mel_mapa on public.agrigis_mapa_elementos (mapa_id, updated_at, id);
create index if not exists agr_map_org on public.agrigis_mapas (org_id);
create index if not exists agr_map_due on public.agrigis_mapas (created_by);

-- Versión anterior de cada elemento: nada se pierde aunque dos personas editen a la vez
create table if not exists public.agrigis_mapa_historial (
  id bigint generated always as identity primary key,
  elemento_id uuid not null, mapa_id uuid not null,
  geom jsonb, props jsonb, origen text, accion text not null,
  hecho_por uuid, hecho_en timestamptz not null default now()
);
create index if not exists agr_mhi_mapa on public.agrigis_mapa_historial (mapa_id, hecho_en desc);

-- Fotos de las fichas de campo (comprimidas en el celular, máximo ~200 KB). Privadas: solo las ve quien ve el mapa
create table if not exists public.agrigis_mapa_fotos (
  id uuid primary key default gen_random_uuid(),
  mapa_id uuid not null references public.agrigis_mapas(id) on delete cascade,
  elemento_id uuid not null,
  foto text not null check (foto like 'data:image/%' and length(foto) < 280000),
  lat double precision, lng double precision, tomada_en timestamptz,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists agr_mfo_el on public.agrigis_mapa_fotos (mapa_id, elemento_id);

-- ---------- Permisos
create or replace function public.agrigis_org_modulo(p_org uuid, p_mod text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.agrigis_organizaciones o where o.id = p_org and o.estado = 'activo'
    and (o.vigencia_hasta is null or o.vigencia_hasta >= current_date) and p_mod = any(o.modulos));
$$;
create or replace function public.agrigis_miembro_real(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.agrigis_org_miembros m where m.org_id = p_org and m.user_id = auth.uid() and m.activo);
$$;
-- La ZEE es un servicio: administrador, o usuario/organización con el módulo «zee»
create or replace function public.agrigis_puede_zee(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case when p_org is not null then public.agrigis_org_modulo(p_org,'zee')
    else public.is_admin_user() or exists(select 1 from public.agrigis_perfiles p where p.user_id = auth.uid() and 'zee' = any(p.modulos)) end;
$$;
create or replace function public.agrigis_mapa_ve(p_mapa uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.agrigis_mapas m where m.id = p_mapa and (
    (m.org_id is null and m.created_by = auth.uid())
    or (m.visibilidad = 'org' and public.agrigis_miembro_real(m.org_id) and public.agrigis_org_modulo(m.org_id,'mapas'))
    or (m.visibilidad = 'vraem' and auth.uid() is not null)
    or (m.visibilidad = 'servicio' and exists(select 1 from unnest(m.orgs_permitidas) x where public.agrigis_miembro_real(x) and public.agrigis_org_modulo(x,'mapas')))
    or (m.compartido_admin and public.is_admin_user())));
$$;
create or replace function public.agrigis_mapa_edita(p_mapa uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.agrigis_mapas m where m.id = p_mapa and (
    (m.org_id is null and m.created_by = auth.uid() and (m.visibilidad = 'privado' or public.is_admin_user()))
    or (m.visibilidad = 'org' and public.agrigis_miembro_real(m.org_id) and public.agrigis_org_modulo(m.org_id,'mapas'))
    or (m.visibilidad in ('vraem','servicio') and public.is_admin_user())
    or (m.compartido_admin and public.is_admin_user())));
$$;
-- Administrar el mapa (nombre, compartir, borrar): dueño; en una organización, también responsable o supervisor
create or replace function public.agrigis_mapa_gestiona(p_mapa uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.agrigis_mapas m where m.id = p_mapa and public.agrigis_mapa_edita(p_mapa) and (
    m.created_by = auth.uid() or m.visibilidad in ('vraem','servicio')
    or exists(select 1 from public.agrigis_org_miembros x where x.org_id = m.org_id and x.user_id = auth.uid() and x.activo and x.rol in ('responsable','supervisor'))));
$$;

-- ---------- Fecha del servidor (la hora del celular no decide) e historial
create or replace function public.agrigis_mapa_sello() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := clock_timestamp(); new.updated_by := auth.uid();
  if tg_op = 'UPDATE' then
    new.created_by := old.created_by; new.created_at := old.created_at;
    if tg_table_name = 'agrigis_mapa_elementos' then
      if new.mapa_id <> old.mapa_id then raise exception 'No se puede mover un elemento a otro mapa'; end if;
      if (new.geom, new.props, new.eliminado) is distinct from (old.geom, old.props, old.eliminado) then
        insert into public.agrigis_mapa_historial(elemento_id, mapa_id, geom, props, origen, accion, hecho_por)
        values (old.id, old.mapa_id, old.geom, old.props, old.origen, case when new.eliminado and not old.eliminado then 'borrado' else 'cambio' end, auth.uid());
      end if;
    end if;
  else new.created_by := coalesce(auth.uid(), new.created_by);
  end if;
  return new;
end $$;
drop trigger if exists agr_map_sello on public.agrigis_mapas;
create trigger agr_map_sello before insert or update on public.agrigis_mapas for each row execute function public.agrigis_mapa_sello();
drop trigger if exists agr_mel_sello on public.agrigis_mapa_elementos;
create trigger agr_mel_sello before insert or update on public.agrigis_mapa_elementos for each row execute function public.agrigis_mapa_sello();

-- Quien solo puede editar polígonos no puede cambiar a quién se muestra el mapa
create or replace function public.agrigis_mapa_guardia() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;   -- mantenimiento desde el panel de Supabase
  if (new.org_id, new.tipo) is distinct from (old.org_id, old.tipo) then raise exception 'No se puede cambiar el tipo ni la organización de un mapa'; end if;
  if new.compartido_admin is distinct from old.compartido_admin and not public.agrigis_mapa_es_duenio(old.id) then
    raise exception 'Solo el dueño del mapa puede compartirlo con AGRIGIS'; end if;
  return new;
end $$;
create or replace function public.agrigis_mapa_es_duenio(p_mapa uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.agrigis_mapas m where m.id = p_mapa and (
    (m.org_id is null and m.created_by = auth.uid())
    or exists(select 1 from public.agrigis_org_miembros x where x.org_id = m.org_id and x.user_id = auth.uid() and x.activo and x.rol = 'responsable')));
$$;
drop trigger if exists agr_map_guardia on public.agrigis_mapas;
create trigger agr_map_guardia before update on public.agrigis_mapas for each row execute function public.agrigis_mapa_guardia();

-- Reglas de trabajo de la ZEE: el técnico solo toca las zonas que le asignaron y solo en la etapa de campo;
-- una ZEE aprobada no se modifica (hay que reabrirla o hacer una versión nueva)
create or replace function public.agrigis_zee_guardia() returns trigger
language plpgsql security definer set search_path = public as $$
declare m record; yo text := auth.uid()::text;
begin
  select tipo, etapa into m from public.agrigis_mapas where id = new.mapa_id;
  if m.tipo is distinct from 'zee' or yo is null then return new; end if;
  if m.etapa = 'aprobado' then raise exception 'Esta ZEE ya está aprobada. Reábrela o crea una versión nueva para modificarla'; end if;
  if public.agrigis_mapa_gestiona(new.mapa_id) then return new; end if;
  if m.etapa <> 'campo' then raise exception 'La ZEE no está en etapa de campo'; end if;
  if coalesce(new.props->>'asignado','') <> yo or (tg_op = 'UPDATE' and coalesce(old.props->>'asignado','') <> yo) then
    raise exception 'Esta zona no está asignada a ti'; end if;
  if coalesce(new.props->>'estado','') not in ('','pendiente','verificada','corregida') then raise exception 'Solo el revisor puede aprobar'; end if;
  return new;
end $$;
drop trigger if exists agr_mel_guardia on public.agrigis_mapa_elementos;
create trigger agr_mel_guardia before insert or update on public.agrigis_mapa_elementos for each row execute function public.agrigis_zee_guardia();

-- ---------- Seguridad por fila
alter table public.agrigis_mapas enable row level security;
alter table public.agrigis_mapa_elementos enable row level security;
alter table public.agrigis_mapa_historial enable row level security;
alter table public.agrigis_mapa_fotos enable row level security;
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname='public' and tablename in ('agrigis_mapas','agrigis_mapa_elementos','agrigis_mapa_historial','agrigis_mapa_fotos') loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop; end $$;

create policy agr_map_sel on public.agrigis_mapas for select to authenticated using (created_by = auth.uid() and org_id is null or public.agrigis_mapa_ve(id));
create policy agr_map_ins on public.agrigis_mapas for insert to authenticated with check (
  created_by = auth.uid()
  and (visibilidad = 'privado'
    or (visibilidad = 'org' and public.agrigis_miembro_real(org_id) and public.agrigis_org_modulo(org_id,'mapas'))
    or (visibilidad in ('vraem','servicio') and public.is_admin_user()))
  and (sector is null or public.is_admin_user())
  and (tipo <> 'zee' or public.agrigis_puede_zee(org_id)));
create policy agr_map_upd on public.agrigis_mapas for update to authenticated using (public.agrigis_mapa_gestiona(id))
  with check ((visibilidad in ('privado','org') or public.is_admin_user()) and (sector is null or public.is_admin_user()));

create policy agr_mel_sel on public.agrigis_mapa_elementos for select to authenticated using (public.agrigis_mapa_ve(mapa_id));
create policy agr_mel_ins on public.agrigis_mapa_elementos for insert to authenticated with check (public.agrigis_mapa_edita(mapa_id));
create policy agr_mel_upd on public.agrigis_mapa_elementos for update to authenticated using (public.agrigis_mapa_edita(mapa_id)) with check (public.agrigis_mapa_edita(mapa_id));
create policy agr_mhi_sel on public.agrigis_mapa_historial for select to authenticated using (public.agrigis_mapa_edita(mapa_id));

create policy agr_mfo_sel on public.agrigis_mapa_fotos for select to authenticated using (public.agrigis_mapa_ve(mapa_id));
create policy agr_mfo_ins on public.agrigis_mapa_fotos for insert to authenticated with check (created_by = auth.uid() and public.agrigis_mapa_edita(mapa_id));

-- Sin borrado físico: se marca «eliminado» para que la app y QGIS se enteren y se pueda recuperar
revoke all on public.agrigis_mapas, public.agrigis_mapa_elementos, public.agrigis_mapa_historial, public.agrigis_mapa_fotos from anon, authenticated;
grant select, insert, update on public.agrigis_mapas, public.agrigis_mapa_elementos to authenticated;
grant select on public.agrigis_mapa_historial to authenticated;
grant select, insert on public.agrigis_mapa_fotos to authenticated;
revoke all on function public.agrigis_org_modulo(uuid,text), public.agrigis_miembro_real(uuid), public.agrigis_puede_zee(uuid), public.agrigis_mapa_ve(uuid),
  public.agrigis_mapa_edita(uuid), public.agrigis_mapa_gestiona(uuid), public.agrigis_mapa_es_duenio(uuid) from public, anon;
grant execute on function public.agrigis_org_modulo(uuid,text), public.agrigis_miembro_real(uuid), public.agrigis_puede_zee(uuid), public.agrigis_mapa_ve(uuid),
  public.agrigis_mapa_edita(uuid), public.agrigis_mapa_gestiona(uuid), public.agrigis_mapa_es_duenio(uuid) to authenticated;
notify pgrst, 'reload schema';

-- Comprobación: debe devolver 4 tablas con seguridad = true
select relname as tabla, relrowsecurity as seguridad from pg_class where relname in ('agrigis_mapas','agrigis_mapa_elementos','agrigis_mapa_historial','agrigis_mapa_fotos') order by 1;
