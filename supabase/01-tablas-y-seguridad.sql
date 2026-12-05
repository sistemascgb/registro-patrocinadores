-- ============================================================================
-- Accesos Bellavista · Supabase · formularios de proveedores y staff
-- Ejecutar UNA vez en: Supabase > SQL Editor > New query > pegar todo > Run.
-- Es seguro volver a ejecutarlo (no duplica ni borra nada).
--
-- Regla general: las personas de fuera SOLO pueden registrar. Nadie de fuera puede
-- leer, modificar ni borrar registros. Los registros los lee el club desde Supabase.
-- ============================================================================

-- 1) Registros de proveedores ------------------------------------------------
create table if not exists public.registros_proveedor (
  id      uuid primary key default gen_random_uuid(),
  creado  timestamptz not null default now(),
  datos   jsonb not null check (pg_column_size(datos) < 60000),
  estado  text  not null default 'pendiente'
);
alter table public.registros_proveedor enable row level security;
revoke all on table public.registros_proveedor from anon, authenticated;
grant insert on table public.registros_proveedor to anon;
drop policy if exists "externos solo registran" on public.registros_proveedor;
create policy "externos solo registran" on public.registros_proveedor
  for insert to anon with check (estado = 'pendiente');

-- 2) Registros de staff externo ----------------------------------------------
create table if not exists public.registros_staff (
  id      uuid primary key default gen_random_uuid(),
  creado  timestamptz not null default now(),
  datos   jsonb not null check (pg_column_size(datos) < 200000),
  estado  text  not null default 'pendiente'
);
alter table public.registros_staff enable row level security;
revoke all on table public.registros_staff from anon, authenticated;
grant insert on table public.registros_staff to anon;
drop policy if exists "externos solo registran" on public.registros_staff;
create policy "externos solo registran" on public.registros_staff
  for insert to anon with check (estado = 'pendiente');

-- 3) Lista de eventos que muestra el formulario de staff (solo lectura pública) ---
--    Solo contiene nombre y fechas del evento: nada de personas ni datos internos.
create table if not exists public.eventos_publicos (
  id          text primary key,
  nombre      text not null,
  area        text,
  fini        date,
  ffin        date,
  actualizado timestamptz not null default now()
);
alter table public.eventos_publicos enable row level security;
revoke all on table public.eventos_publicos from anon, authenticated;
grant select on table public.eventos_publicos to anon;
drop policy if exists "todos ven la lista de eventos" on public.eventos_publicos;
create policy "todos ven la lista de eventos" on public.eventos_publicos
  for select to anon using (true);

-- 4) Espacio privado para la foto de identificación del proveedor ------------
--    Privado: no hay enlace público. Solo JPG, máximo 5 MB. Los externos solo pueden subir.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ine-proveedores', 'ine-proveedores', false, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];

drop policy if exists "externos suben identificacion" on storage.objects;
create policy "externos suben identificacion" on storage.objects
  for insert to anon
  with check (
    bucket_id = 'ine-proveedores'
    and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/frente\.jpg$'
  );

-- 5) Verificación: debe mostrar las 3 tablas con seguridad activada (true) --------
select c.relname as tabla, c.relrowsecurity as seguridad_activada
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('registros_patrocinio','registros_proveedor','registros_staff','eventos_publicos')
order by 1;
