-- =====================================================================
-- AGRIGIS · Seguridad: solo un administrador puede otorgar o quitar is_admin
-- Ejecutado en Supabase (proyecto ldsencyeydodpgtmddji) el 2026-12-11.
-- Motivo: la política "usuarios actualizan su propio perfil" permitía que
-- cualquier usuario se pusiera is_admin = true y viera los datos de todos.
-- No modifica datos. Para revertir: drop trigger trg_proteger_is_admin on public.agrigis_perfiles;
-- =====================================================================
create or replace function public.proteger_is_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;  -- SQL Editor / servicio interno
  if tg_op = 'INSERT' then
    if coalesce(new.is_admin,false) and not public.is_admin_user() then new.is_admin := false; end if;
  elsif tg_op = 'UPDATE' then
    if new.is_admin is distinct from old.is_admin and not public.is_admin_user() then new.is_admin := old.is_admin; end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_proteger_is_admin on public.agrigis_perfiles;
create trigger trg_proteger_is_admin
before insert or update on public.agrigis_perfiles
for each row execute function public.proteger_is_admin();
