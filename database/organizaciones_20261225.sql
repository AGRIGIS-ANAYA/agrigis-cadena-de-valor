-- =====================================================================
-- AGRIGIS · Organizaciones (municipalidades, cooperativas, asociaciones,
-- instituciones) con sus propios espacios: beneficiarios, parcelas,
-- técnicos, visitas, actividades y entregas; planes y pagos; solicitudes
-- de productores independientes.  2026-12-25
-- Proyecto: ldsencyeydodpgtmddji
-- SOLO AGREGA tablas, funciones y políticas nuevas. No borra ni cambia
-- datos existentes (agrigis_kv, agrigis_perfiles, agrigis_publicaciones).
-- Se puede ejecutar más de una vez.
-- =====================================================================

-- ---------- Columnas nuevas en perfiles (accesos del productor independiente)
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='agrigis_perfiles' and column_name='modulos') then
    alter table public.agrigis_perfiles add column modulos text[] default array['campo'];
    -- los usuarios que ya existen conservan todo lo que usan hoy
    update public.agrigis_perfiles set modulos = array['campo','acopio','transformacion','asistencia'];
  end if;
end $$;
alter table public.agrigis_perfiles add column if not exists cultivos text[] default array['cacao'];
alter table public.agrigis_perfiles add column if not exists aprobado boolean default true;

-- ---------- Novedades con fecha de vencimiento (pendiente desde v26)
alter table public.agrigis_publicaciones add column if not exists vence date;

-- ---------- Tablas
create table if not exists public.agrigis_organizaciones (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  tipo text not null default 'municipalidad' check (tipo in ('municipalidad','cooperativa','asociacion','institucion','ong','empresa','otro')),
  ruc text, distrito text, contacto text, telefono text, correo text,
  cultivos text[] not null default array['cacao'],
  logo_url text, color text,
  modulos text[] not null default array['beneficiarios','parcelas','tecnicos','visitas','actividades','revisiones','reportes'],
  plan text not null default 'basico' check (plan in ('prueba','basico','estandar','premium')),
  limite_mb integer not null default 1024,
  limite_usuarios integer not null default 10,
  monto_anual numeric(10,2) default 0,
  vigencia_hasta date,
  estado text not null default 'activo' check (estado in ('activo','suspendido')),
  notas text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);

create table if not exists public.agrigis_org_miembros (
  org_id uuid not null references public.agrigis_organizaciones(id) on delete cascade,
  user_id uuid not null,
  rol text not null default 'tecnico' check (rol in ('responsable','supervisor','tecnico')),
  nombre text, dni text, telefono text, correo text,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);

create table if not exists public.agrigis_productores (
  id uuid primary key default gen_random_uuid(),
  dni text, nombres text not null, apellidos text,
  sexo text check (sexo in ('F','M') or sexo is null),
  telefono text, comunidad text, distrito text,
  cultivo text default 'cacao',
  user_id uuid,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists agrigis_productores_dni_uq on public.agrigis_productores (dni) where dni is not null and dni <> '';

create table if not exists public.agrigis_org_productores (
  org_id uuid not null references public.agrigis_organizaciones(id) on delete cascade,
  productor_id uuid not null references public.agrigis_productores(id) on delete cascade,
  codigo text, tecnico_id uuid,
  estado text not null default 'activo',
  fecha_alta date not null default current_date,
  primary key (org_id, productor_id)
);

create table if not exists public.agrigis_parcelas (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references public.agrigis_organizaciones(id) on delete cascade,
  productor_id uuid references public.agrigis_productores(id) on delete set null,
  nombre text, cultivo text default 'cacao', variedad text,
  ha numeric(12,4), puntos jsonb not null, lat double precision, lng double precision,
  tecnico_id uuid,
  estado text not null default 'pendiente' check (estado in ('pendiente','aprobado','observado')),
  observacion text, revisado_por uuid, revisado_en timestamptz,
  origen text default 'app',
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.agrigis_visitas (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.agrigis_organizaciones(id) on delete cascade,
  productor_id uuid references public.agrigis_productores(id) on delete set null,
  parcela_id uuid references public.agrigis_parcelas(id) on delete set null,
  tecnico_id uuid default auth.uid(),
  fecha date not null default current_date, hora text,
  lat double precision, lng double precision, precision_m numeric,
  tipo text, hallazgos text, recomendaciones text, fotos jsonb default '[]'::jsonb,
  estado text not null default 'pendiente' check (estado in ('pendiente','aprobado','observado')),
  observacion text, revisado_por uuid, revisado_en timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.agrigis_actividades (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.agrigis_organizaciones(id) on delete cascade,
  nombre text not null,
  tipo text default 'entrega' check (tipo in ('entrega','capacitacion','obra','asistencia','otro')),
  descripcion text, unidad text, meta numeric, cultivo text,
  fecha_inicio date, fecha_fin date,
  estado text not null default 'en_curso',
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.agrigis_entregas (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.agrigis_organizaciones(id) on delete cascade,
  actividad_id uuid references public.agrigis_actividades(id) on delete cascade,
  productor_id uuid references public.agrigis_productores(id) on delete set null,
  cantidad numeric, fecha date not null default current_date,
  lat double precision, lng double precision, foto_url text, nota text,
  tecnico_id uuid default auth.uid(),
  estado text not null default 'pendiente' check (estado in ('pendiente','aprobado','observado')),
  observacion text, revisado_por uuid, revisado_en timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.agrigis_org_registros (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.agrigis_organizaciones(id) on delete cascade,
  area text not null, ficha text not null,
  productor_id uuid references public.agrigis_productores(id) on delete set null,
  fecha date not null default current_date,
  datos jsonb not null default '{}'::jsonb,
  lat double precision, lng double precision, foto_url text,
  tecnico_id uuid default auth.uid(),
  estado text not null default 'pendiente' check (estado in ('pendiente','aprobado','observado')),
  observacion text, revisado_por uuid, revisado_en timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.agrigis_pagos (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.agrigis_organizaciones(id) on delete cascade,
  fecha date not null default current_date,
  monto numeric(10,2) not null,
  periodo_desde date, periodo_hasta date,
  medio text, referencia text, notas text,
  created_at timestamptz not null default now()
);

create table if not exists public.agrigis_solicitudes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  nombre text, dni text, telefono text, distrito text,
  cultivos text[] default array['cacao'],
  actividades text[] default array['campo'],
  mensaje text,
  estado text not null default 'pendiente' check (estado in ('pendiente','aprobada','rechazada')),
  created_at timestamptz not null default now()
);

-- ---------- Funciones de ayuda (security definer: evitan recursión en RLS)
create or replace function public.agrigis_rol_org(p_org uuid)
returns text language sql stable security definer set search_path = public as $$
  select rol from public.agrigis_org_miembros where org_id = p_org and user_id = auth.uid() and activo limit 1
$$;
create or replace function public.agrigis_es_miembro(p_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin_user() or exists(select 1 from public.agrigis_org_miembros where org_id = p_org and user_id = auth.uid() and activo)
$$;
create or replace function public.agrigis_es_gestor(p_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin_user() or exists(select 1 from public.agrigis_org_miembros where org_id = p_org and user_id = auth.uid() and activo and rol in ('responsable','supervisor'))
$$;
create or replace function public.agrigis_mi_dni()
returns text language sql stable security definer set search_path = public as $$
  select nullif(trim(dni),'') from public.agrigis_perfiles where user_id = auth.uid() limit 1
$$;
create or replace function public.agrigis_ve_productor(p_prod uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin_user()
    or exists(select 1 from public.agrigis_productores p where p.id = p_prod and (p.created_by = auth.uid() or p.user_id = auth.uid() or (p.dni is not null and p.dni = public.agrigis_mi_dni())))
    or exists(select 1 from public.agrigis_org_productores op join public.agrigis_org_miembros m on m.org_id = op.org_id
              where op.productor_id = p_prod and m.user_id = auth.uid() and m.activo)
$$;

-- El productor puede ver el nombre de las organizaciones que le dieron beneficios o visitas
create or replace function public.agrigis_soy_beneficiario(p_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.agrigis_org_productores op join public.agrigis_productores p on p.id = op.productor_id
                where op.org_id = p_org and (p.user_id = auth.uid() or (p.dni is not null and p.dni = public.agrigis_mi_dni())))
$$;

-- Solo el administrador o el gestor de la organización pueden cambiar el estado de revisión
create or replace function public.agrigis_proteger_revision()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if new.org_id is not null and public.agrigis_es_gestor(new.org_id) then
    if new.estado is distinct from old.estado then new.revisado_por := auth.uid(); new.revisado_en := now(); end if;
    return new;
  end if;
  if new.org_id is null and public.is_admin_user() then return new; end if;
  -- técnico u otro usuario: no puede aprobar; si corrige algo observado, vuelve a pendiente
  if old.estado = 'observado' then new.estado := 'pendiente';
  else new.estado := old.estado; end if;
  new.revisado_por := old.revisado_por; new.revisado_en := old.revisado_en;
  return new;
end $$;
do $$ begin
  perform 1;
  execute 'drop trigger if exists trg_rev_parcelas on public.agrigis_parcelas';
  execute 'create trigger trg_rev_parcelas before update on public.agrigis_parcelas for each row execute function public.agrigis_proteger_revision()';
  execute 'drop trigger if exists trg_rev_visitas on public.agrigis_visitas';
  execute 'create trigger trg_rev_visitas before update on public.agrigis_visitas for each row execute function public.agrigis_proteger_revision()';
  execute 'drop trigger if exists trg_rev_registros on public.agrigis_org_registros';
  execute 'create trigger trg_rev_registros before update on public.agrigis_org_registros for each row execute function public.agrigis_proteger_revision()';
  execute 'drop trigger if exists trg_rev_entregas on public.agrigis_entregas';
  execute 'create trigger trg_rev_entregas before update on public.agrigis_entregas for each row execute function public.agrigis_proteger_revision()';
end $$;

-- Fecha de actualización de parcelas (para no pisar cambios entre la app y QGIS)
create or replace function public.agrigis_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists trg_touch_parcelas on public.agrigis_parcelas;
create trigger trg_touch_parcelas before update on public.agrigis_parcelas for each row execute function public.agrigis_touch();
drop trigger if exists trg_touch_productores on public.agrigis_productores;
create trigger trg_touch_productores before update on public.agrigis_productores for each row execute function public.agrigis_touch();

-- Consumo del sistema (solo administrador): base de datos, archivos, usuarios
create or replace function public.agrigis_uso()
returns jsonb language plpgsql stable security definer set search_path = public, storage, auth as $$
declare r jsonb;
begin
  if not public.is_admin_user() then raise exception 'Solo el administrador'; end if;
  select jsonb_build_object(
    'db_bytes', pg_database_size(current_database()),
    'storage_bytes', coalesce((select sum((metadata->>'size')::bigint) from storage.objects), 0),
    'storage_por_org', coalesce((select jsonb_object_agg(k, v) from (
        select split_part(name, '/', 2) as k, sum((metadata->>'size')::bigint) as v
        from storage.objects where name like 'org/%' group by 1) s), '{}'::jsonb),
    'usuarios', (select count(*) from auth.users),
    'usuarios_activos_30d', (select count(*) from auth.users where last_sign_in_at > now() - interval '30 days'),
    'organizaciones', (select count(*) from public.agrigis_organizaciones),
    'productores', (select count(*) from public.agrigis_productores),
    'parcelas', (select count(*) from public.agrigis_parcelas),
    'visitas', (select count(*) from public.agrigis_visitas)
  ) into r;
  return r;
end $$;

-- Al aprobar una solicitud se aplican los módulos al perfil del productor
create or replace function public.agrigis_aprobar_solicitud(p_id uuid, p_modulos text[])
returns void language plpgsql security definer set search_path = public as $$
declare s record;
begin
  if not public.is_admin_user() then raise exception 'Solo el administrador'; end if;
  select * into s from public.agrigis_solicitudes where id = p_id;
  update public.agrigis_solicitudes set estado = 'aprobada' where id = p_id;
  update public.agrigis_perfiles set modulos = p_modulos, aprobado = true, cultivos = coalesce(s.cultivos, cultivos) where user_id = s.user_id;
end $$;

-- Registrar o vincular un beneficiario por DNI sin duplicarlo ni exponer datos de otra organización
create or replace function public.agrigis_vincular_productor(p_org uuid, p_dni text, p_nombres text, p_apellidos text,
  p_sexo text, p_telefono text, p_comunidad text, p_distrito text, p_cultivo text, p_tecnico uuid, p_codigo text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_dni text := nullif(trim(coalesce(p_dni,'')),'');
begin
  if not public.agrigis_es_miembro(p_org) then raise exception 'No pertenece a la organización'; end if;
  if v_dni is not null then select id into v_id from public.agrigis_productores where dni = v_dni limit 1; end if;
  if v_id is null then
    insert into public.agrigis_productores(dni, nombres, apellidos, sexo, telefono, comunidad, distrito, cultivo, created_by)
    values (v_dni, p_nombres, p_apellidos, nullif(p_sexo,''), p_telefono, p_comunidad, p_distrito, coalesce(nullif(p_cultivo,''),'cacao'), auth.uid())
    returning id into v_id;
  end if;
  insert into public.agrigis_org_productores(org_id, productor_id, tecnico_id, codigo)
  values (p_org, v_id, p_tecnico, p_codigo)
  on conflict (org_id, productor_id) do update set tecnico_id = coalesce(excluded.tecnico_id, agrigis_org_productores.tecnico_id), codigo = coalesce(excluded.codigo, agrigis_org_productores.codigo);
  return v_id;
end $$;

-- ---------- Seguridad por filas (RLS)
alter table public.agrigis_organizaciones enable row level security;
alter table public.agrigis_org_miembros enable row level security;
alter table public.agrigis_productores enable row level security;
alter table public.agrigis_org_productores enable row level security;
alter table public.agrigis_parcelas enable row level security;
alter table public.agrigis_visitas enable row level security;
alter table public.agrigis_actividades enable row level security;
alter table public.agrigis_entregas enable row level security;
alter table public.agrigis_pagos enable row level security;
alter table public.agrigis_org_registros enable row level security;
alter table public.agrigis_solicitudes enable row level security;

do $$ declare t text; p text; begin
  for t, p in select tablename, policyname from pg_policies
      where schemaname='public' and policyname like 'agr\_%'
        and tablename in ('agrigis_organizaciones','agrigis_org_miembros','agrigis_productores','agrigis_org_productores','agrigis_parcelas',
                          'agrigis_visitas','agrigis_actividades','agrigis_entregas','agrigis_pagos','agrigis_org_registros','agrigis_solicitudes') loop
    execute format('drop policy if exists %I on public.%I', p, t);
  end loop;
end $$;

-- Organizaciones: miembros las ven; solo el administrador las crea y edita (plan, módulos, vigencia)
create policy agr_org_sel on public.agrigis_organizaciones for select to authenticated using (public.agrigis_es_miembro(id) or public.agrigis_soy_beneficiario(id));
create policy agr_org_ins on public.agrigis_organizaciones for insert to authenticated with check (public.is_admin_user());
create policy agr_org_upd on public.agrigis_organizaciones for update to authenticated using (public.is_admin_user()) with check (public.is_admin_user());
create policy agr_org_del on public.agrigis_organizaciones for delete to authenticated using (public.is_admin_user());

-- Miembros: la organización ve a los suyos; el responsable registra técnicos y supervisores
create policy agr_mie_sel on public.agrigis_org_miembros for select to authenticated using (user_id = auth.uid() or public.agrigis_es_miembro(org_id));
create policy agr_mie_ins on public.agrigis_org_miembros for insert to authenticated with check (public.is_admin_user() or (public.agrigis_rol_org(org_id) = 'responsable' and rol <> 'responsable'));
create policy agr_mie_upd on public.agrigis_org_miembros for update to authenticated using (public.is_admin_user() or public.agrigis_rol_org(org_id) = 'responsable') with check (public.is_admin_user() or rol <> 'responsable');
create policy agr_mie_del on public.agrigis_org_miembros for delete to authenticated using (public.is_admin_user());

-- Productores (beneficiarios)
create policy agr_pro_sel on public.agrigis_productores for select to authenticated using (public.agrigis_ve_productor(id));
create policy agr_pro_ins on public.agrigis_productores for insert to authenticated with check (created_by = auth.uid());
create policy agr_pro_upd on public.agrigis_productores for update to authenticated using (public.agrigis_ve_productor(id)) with check (true);
create policy agr_pro_del on public.agrigis_productores for delete to authenticated using (public.is_admin_user());

create policy agr_op_sel on public.agrigis_org_productores for select to authenticated using (public.agrigis_es_miembro(org_id));
create policy agr_op_ins on public.agrigis_org_productores for insert to authenticated with check (public.agrigis_es_miembro(org_id));
create policy agr_op_upd on public.agrigis_org_productores for update to authenticated using (public.agrigis_es_miembro(org_id));
create policy agr_op_del on public.agrigis_org_productores for delete to authenticated using (public.agrigis_es_gestor(org_id));

-- Parcelas: de la organización o del productor independiente (org_id vacío)
create policy agr_par_sel on public.agrigis_parcelas for select to authenticated using (
  (org_id is not null and public.agrigis_es_miembro(org_id)) or (org_id is null and (created_by = auth.uid() or public.is_admin_user()))
  or (productor_id is not null and public.agrigis_ve_productor(productor_id) and org_id is null));
create policy agr_par_ins on public.agrigis_parcelas for insert to authenticated with check (
  created_by = auth.uid() and (org_id is null or public.agrigis_es_miembro(org_id)));
create policy agr_par_upd on public.agrigis_parcelas for update to authenticated using (
  (org_id is not null and (public.agrigis_es_gestor(org_id) or (created_by = auth.uid() and estado <> 'aprobado')))
  or (org_id is null and (created_by = auth.uid() or public.is_admin_user())));
create policy agr_par_del on public.agrigis_parcelas for delete to authenticated using (
  (org_id is not null and public.agrigis_es_gestor(org_id)) or (org_id is null and (created_by = auth.uid() or public.is_admin_user())));

-- Visitas y entregas: la organización; el productor ve las suyas (por DNI)
create policy agr_vis_sel on public.agrigis_visitas for select to authenticated using (public.agrigis_es_miembro(org_id) or (productor_id is not null and exists(select 1 from public.agrigis_productores p where p.id = productor_id and (p.user_id = auth.uid() or (p.dni is not null and p.dni = public.agrigis_mi_dni())))));
create policy agr_vis_ins on public.agrigis_visitas for insert to authenticated with check (public.agrigis_es_miembro(org_id));
create policy agr_vis_upd on public.agrigis_visitas for update to authenticated using (public.agrigis_es_gestor(org_id) or (tecnico_id = auth.uid() and estado <> 'aprobado'));
create policy agr_vis_del on public.agrigis_visitas for delete to authenticated using (public.agrigis_es_gestor(org_id));

create policy agr_act_sel on public.agrigis_actividades for select to authenticated using (public.agrigis_es_miembro(org_id) or exists(select 1 from public.agrigis_entregas e join public.agrigis_productores p on p.id = e.productor_id where e.actividad_id = agrigis_actividades.id and p.dni is not null and p.dni = public.agrigis_mi_dni()));
create policy agr_act_ins on public.agrigis_actividades for insert to authenticated with check (public.agrigis_es_gestor(org_id));
create policy agr_act_upd on public.agrigis_actividades for update to authenticated using (public.agrigis_es_gestor(org_id));
create policy agr_act_del on public.agrigis_actividades for delete to authenticated using (public.agrigis_es_gestor(org_id));

create policy agr_ent_sel on public.agrigis_entregas for select to authenticated using (public.agrigis_es_miembro(org_id) or (productor_id is not null and exists(select 1 from public.agrigis_productores p where p.id = productor_id and (p.user_id = auth.uid() or (p.dni is not null and p.dni = public.agrigis_mi_dni())))));
create policy agr_ent_ins on public.agrigis_entregas for insert to authenticated with check (public.agrigis_es_miembro(org_id));
create policy agr_ent_upd on public.agrigis_entregas for update to authenticated using (public.agrigis_es_gestor(org_id) or (tecnico_id = auth.uid() and estado <> 'aprobado'));
create policy agr_ent_del on public.agrigis_entregas for delete to authenticated using (public.agrigis_es_gestor(org_id));

-- Registros de la cadena (finca, acopio, transformación) de la organización
create policy agr_reg_sel on public.agrigis_org_registros for select to authenticated using (public.agrigis_es_miembro(org_id));
create policy agr_reg_ins on public.agrigis_org_registros for insert to authenticated with check (public.agrigis_es_miembro(org_id));
create policy agr_reg_upd on public.agrigis_org_registros for update to authenticated using (public.agrigis_es_gestor(org_id) or (tecnico_id = auth.uid() and estado <> 'aprobado'));
create policy agr_reg_del on public.agrigis_org_registros for delete to authenticated using (public.agrigis_es_gestor(org_id));

-- Pagos: solo el administrador; la organización ve los suyos
create policy agr_pag_sel on public.agrigis_pagos for select to authenticated using (public.is_admin_user() or public.agrigis_rol_org(org_id) = 'responsable');
create policy agr_pag_all on public.agrigis_pagos for insert to authenticated with check (public.is_admin_user());
create policy agr_pag_upd on public.agrigis_pagos for update to authenticated using (public.is_admin_user());
create policy agr_pag_del on public.agrigis_pagos for delete to authenticated using (public.is_admin_user());

-- Solicitudes de acceso de productores independientes
create policy agr_sol_sel on public.agrigis_solicitudes for select to authenticated using (user_id = auth.uid() or public.is_admin_user());
create policy agr_sol_ins on public.agrigis_solicitudes for insert to authenticated with check (user_id = auth.uid());
create policy agr_sol_upd on public.agrigis_solicitudes for update to authenticated using (public.is_admin_user());

-- Índices para consultas rápidas
create index if not exists agr_par_org on public.agrigis_parcelas(org_id);
create index if not exists agr_vis_org on public.agrigis_visitas(org_id, fecha);
create index if not exists agr_ent_org on public.agrigis_entregas(org_id, actividad_id);
create index if not exists agr_op_tec on public.agrigis_org_productores(org_id, tecnico_id);
create index if not exists agr_reg_org on public.agrigis_org_registros(org_id, area, ficha);
create index if not exists agr_mie_user on public.agrigis_org_miembros(user_id);
