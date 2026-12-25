-- =====================================================================
-- AGRIGIS v38 · Historial de cambios (quién creó, cambió o borró), quién
-- registró cada beneficiario y lista de cuentas para el administrador.
-- SOLO AGREGA. No borra ni cambia datos existentes. Se puede repetir.
-- Requiere organizaciones_20261225.sql (ya ejecutado).
-- =====================================================================

alter table public.agrigis_org_productores add column if not exists registrado_por uuid default auth.uid();

create table if not exists public.agrigis_auditoria (
  id bigserial primary key,
  fecha timestamptz not null default now(),
  usuario uuid default auth.uid(),
  usuario_nombre text,
  tabla text not null,
  registro_id text,
  accion text not null check (accion in ('crear','cambiar','borrar')),
  org_id uuid,
  antes jsonb,
  despues jsonb
);
create index if not exists agr_aud_fecha on public.agrigis_auditoria(fecha desc);
create index if not exists agr_aud_org on public.agrigis_auditoria(org_id, fecha desc);
create index if not exists agr_aud_tabla on public.agrigis_auditoria(tabla, registro_id);

create or replace function public.agrigis_auditar()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_old jsonb; v_new jsonb; v_id text; v_org uuid; v_nom text; v_acc text;
begin
  v_old := case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) else null end;
  v_new := case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) else null end;
  if tg_table_name = 'agrigis_kv' then
    -- solo el mapa (áreas, puntos, áreas de conservación); el resto se guarda muy seguido
    if coalesce(v_new->>'data_key', v_old->>'data_key') !~ '_(aq_areas|aq_waypoints|aliado)$' then return coalesce(new, old); end if;
    if tg_op = 'UPDATE' and (v_old->>'value') is not distinct from (v_new->>'value') then return new; end if;
    v_id := coalesce(v_new->>'data_key', v_old->>'data_key');
  else
    if tg_op = 'UPDATE' and (v_old - 'updated_at') = (v_new - 'updated_at') then return new; end if;
    v_id := coalesce(v_new->>'id', v_old->>'id', (coalesce(v_new, v_old)->>'org_id') || '/' || coalesce(v_new->>'productor_id', v_old->>'productor_id', v_new->>'user_id', v_old->>'user_id'));
  end if;
  begin v_org := nullif(coalesce(v_new->>'org_id', v_old->>'org_id', case when tg_table_name='agrigis_organizaciones' then coalesce(v_new->>'id', v_old->>'id') end), '')::uuid;
  exception when others then v_org := null; end;
  select coalesce(
      (select m.nombre from public.agrigis_org_miembros m where m.user_id = auth.uid() and m.nombre is not null limit 1),
      (select p.nombre from public.agrigis_perfiles p where p.user_id = auth.uid() limit 1)) into v_nom;
  v_acc := case tg_op when 'INSERT' then 'crear' when 'UPDATE' then 'cambiar' else 'borrar' end;
  insert into public.agrigis_auditoria(usuario, usuario_nombre, tabla, registro_id, accion, org_id, antes, despues)
  values (auth.uid(), coalesce(v_nom, case when auth.uid() is null then 'Sistema' end), tg_table_name, v_id, v_acc, v_org, v_old, v_new);
  return coalesce(new, old);
end $$;

do $$ declare t text; begin
  foreach t in array array['agrigis_organizaciones','agrigis_org_miembros','agrigis_productores','agrigis_org_productores','agrigis_parcelas',
                           'agrigis_visitas','agrigis_actividades','agrigis_entregas','agrigis_org_registros','agrigis_pagos','agrigis_kv'] loop
    execute format('drop trigger if exists trg_auditoria on public.%I', t);
    execute format('create trigger trg_auditoria after insert or update or delete on public.%I for each row execute function public.agrigis_auditar()', t);
  end loop;
end $$;

alter table public.agrigis_auditoria enable row level security;
drop policy if exists agr_aud_sel on public.agrigis_auditoria;
create policy agr_aud_sel on public.agrigis_auditoria for select to authenticated
  using (public.is_admin_user() or (org_id is not null and public.agrigis_es_gestor(org_id)));
-- nadie escribe directo: solo el disparador (security definer). No hay insert/update/delete.

-- Lista de cuentas para el administrador (correo, último ingreso, instituciones y rol)
create or replace function public.agrigis_cuentas()
returns table(user_id uuid, correo text, creado timestamptz, ultimo_ingreso timestamptz, nombre text, predio text, is_admin boolean, instituciones text)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin_user() then raise exception 'Solo el administrador'; end if;
  return query
  select u.id, u.email::text, u.created_at, u.last_sign_in_at, coalesce(p.nombre, m1.nombre), p.predio, coalesce(p.is_admin,false),
         (select string_agg(o.nombre || ' (' || m.rol || case when m.activo then '' else ', inactivo' end || ')', '; ')
            from public.agrigis_org_miembros m join public.agrigis_organizaciones o on o.id = m.org_id where m.user_id = u.id)
  from auth.users u
  left join public.agrigis_perfiles p on p.user_id = u.id
  left join lateral (select mm.nombre from public.agrigis_org_miembros mm where mm.user_id = u.id and mm.nombre is not null limit 1) m1 on true
  order by u.last_sign_in_at desc nulls last;
end $$;

-- Restaurar algo borrado (solo administrador): vuelve a crear la fila tal como estaba
create or replace function public.agrigis_restaurar(p_aud bigint)
returns text language plpgsql security definer set search_path = public as $$
declare a record;
begin
  if not public.is_admin_user() then raise exception 'Solo el administrador'; end if;
  select * into a from public.agrigis_auditoria where id = p_aud;
  if a is null or a.accion <> 'borrar' or a.antes is null then raise exception 'Ese cambio no es un borrado'; end if;
  if a.tabla not in ('agrigis_parcelas','agrigis_visitas','agrigis_entregas','agrigis_org_registros','agrigis_actividades','agrigis_productores','agrigis_org_productores','agrigis_org_miembros') then
    raise exception 'No se puede restaurar desde aquí';
  end if;
  execute format('insert into public.%I select * from jsonb_populate_record(null::public.%I, $1) on conflict do nothing', a.tabla, a.tabla) using a.antes;
  return a.tabla;
end $$;
