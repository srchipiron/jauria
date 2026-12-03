-- Club o grupo privado: solo lo ven quienes son de él (pedido por el dueño: «habrá clubs privados donde no se quiera
-- que se una cualquiera o que cualquiera pueda ver información del club»).
--
-- Con `clubes.privado` encendido, quien no es del club (sin sesión o con la de otro club) no ve la fila del club, y
-- como las reglas de noticias, salidas, comercios y apartados de la web miran esa fila, tampoco ve nada de eso: ni
-- web pública, ni salidas abiertas, ni «Quiero unirme», ni directorio de clubes, ni rutas abiertas. Sale de la Liga
-- y de «Cuándo salimos». Se entra solo con invitación personal o con el enlace de entrada, si quien lo lleva lo abre.
-- `club_privado(slug)` da el nombre para decir «este club es privado» en vez de «no existe».
-- Errores nuevos: ninguno (las inscripciones y solicitudes de fuera usan JAU110 y JAU043).

alter table public.clubes add column privado boolean not null default false;
comment on column public.clubes.privado is 'Club privado: solo lo ven sus miembros (y la administración). Lo cambia quien administra el club.';
grant select (privado) on public.clubes to anon;

drop policy "clubes activos, a la vista de todos" on public.clubes;
create policy "clubes activos y públicos, sin sesión" on public.clubes for select to anon
  using (activo and not privado);
create policy "activos: los públicos, los míos y la administración" on public.clubes for select to authenticated
  using (activo and (not privado or id = any ((select private.mis_clubes())::uuid[]) or (select private.es_admin())));

-- Un club privado no sale en la Liga (pública).
create function private.club_privado_sin_liga() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.privado then
    new.en_liga := false;
  end if;
  return new;
end $$;
create trigger a_privado_sin_liga before insert or update of privado, en_liga on public.clubes
  for each row execute function private.club_privado_sin_liga();

-- Lo que entra por el servidor sin cuenta (solicitudes y gente de fuera en inscripciones) no vale en un club privado.
create function private.no_en_club_privado() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.usuario_id is null and exists (select 1 from public.clubes c where c.id = new.club_id and c.privado) then
    if tg_table_name = 'inscripciones' then
      raise exception 'La inscripción de esta salida no está abierta.' using hint = 'JAU110';
    end if;
    raise exception 'En este club solo se entra con una invitación.' using hint = 'JAU043';
  end if;
  return new;
end $$;
create trigger a_no_en_club_privado before insert on public.solicitudes
  for each row execute function private.no_en_club_privado();
create trigger a_no_en_club_privado before insert on public.inscripciones
  for each row execute function private.no_en_club_privado();

-- «Cuándo salimos»: nada de un club privado.
create or replace function public.cuando_salimos(p_slug text)
returns table (salidas int, dia int, hora int, km int)
language sql
stable
security definer
set search_path = ''
as $$
  with hechas as (
    select s.fecha at time zone 'Europe/Madrid' as local, s.ruta_km
    from public.salidas s
    join public.clubes c on c.id = s.club_id
    where c.slug = p_slug and c.activo and not c.privado
      and s.estado <> 'cancelada'
      and s.fecha < now() and s.fecha > now() - interval '6 months'
  )
  select
    (select count(*) from hechas)::int,
    (select extract(isodow from local)::int from hechas group by 1 order by count(*) desc, 1 limit 1),
    (select extract(hour from local)::int from hechas group by 1 order by count(*) desc, 1 limit 1),
    (select round(avg(ruta_km))::int from hechas where ruta_km > 0)
  where (select count(*) from hechas) >= 2;
$$;

-- Para decir «es privado» en vez de «no existe»: solo el nombre y si es club o grupo.
create function public.club_privado(p_slug text)
returns table (nombre text, tipo text)
language sql stable security definer set search_path = '' as $$
  select c.nombre, c.tipo::text from public.clubes c where c.slug = p_slug and c.activo and c.privado
$$;
revoke all on function public.club_privado(text) from public;
grant execute on function public.club_privado(text) to anon, authenticated;
