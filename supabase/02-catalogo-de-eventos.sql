-- ============================================================================
-- Lista de eventos para el formulario de staff (catálogo de la plataforma).
-- Ejecutar en Supabase > SQL Editor DESPUÉS de 01-tablas-y-seguridad.sql.
-- Se puede volver a ejecutar: actualiza lo que ya existe y agrega lo nuevo.
-- No incluye los eventos de ejemplo ficticios de la plataforma.
-- Cuando agregue eventos al catálogo, la plataforma genera este mismo script actualizado
-- (Logística de patrocinios > Registros externos > Catálogo para el formulario de staff).
-- ============================================================================
insert into public.eventos_publicos (id, nombre, area, fini, ffin) values
  ('EV2zfp1c46', 'Torneo Round Robin Individual', 'Golf', '2026-02-01', '2026-02-01'),
  ('EV2zfp1c47', 'Torneo Golfiza', 'Golf', '2026-02-02', '2026-02-02'),
  ('EV2zfp1c48', 'Torneo Amor y Amistad Mixto', 'Golf', '2026-02-03', '2026-02-03'),
  ('EV2zfp1c49', 'Torneo Interclubes Seniors', 'Golf', '2026-02-04', '2026-02-04'),
  ('EV2zfq1c4a', 'Torneo Anual de Parejas Caballeros', 'Golf', '2026-02-05', '2026-02-05')
on conflict (id) do update
  set nombre = excluded.nombre, area = excluded.area, fini = excluded.fini, ffin = excluded.ffin, actualizado = now();

select id, nombre, fini, ffin from public.eventos_publicos order by fini;
