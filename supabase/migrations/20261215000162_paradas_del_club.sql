-- Jauría · las paradas de siempre del club (15/12/2026; idea sacada de motoruta.es, elegida por el dueño: «Dale»).
--
-- Cada club tiene sus bares de desayuno, sus cafés, sus gasolineras y sus ventas de comer de confianza. Hasta ahora,
-- cada vez que alguien preparaba una salida tenía que escribirlos otra vez. Ahora se guardan solos: cada sitio que se
-- pone en las paradas de una salida (`salidas.paradas`, migración 109) entra en la lista del club, y al preparar la
-- siguiente salen para elegirlos con un toque, los más usados primero.
--
-- - `paradas_del_club`: tipo (desayuno, cafe, repostaje, comida), sitio, cuántas salidas lo han usado y cuándo fue la
--   última. Las ven quienes pueden preparar salidas (`salidas.organizar` o `salidas.proponer`). No se escriben a mano:
--   las pone el disparador de `salidas`. Quien organiza salidas (`salidas.organizar`) puede quitar una de la lista (un
--   sitio que cerró o mal escrito).
-- - Como mucho 100 por club: pasado eso, los sitios nuevos no se apuntan (sin error: la salida se guarda igual).
-- - Sin error JAU nuevo: nada de esto falla delante de nadie.

create table public.paradas_del_club (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  tipo text not null check (tipo in ('desayuno', 'cafe', 'repostaje', 'comida')),
  sitio text not null check (char_length(btrim(sitio)) between 1 and 120),
  veces int not null default 1 check (veces >= 1),
  ultima timestamptz not null default now()
);
comment on table public.paradas_del_club is 'Los sitios de parada que ya ha usado el club (desayuno, café, repostaje, comida), para elegirlos al preparar una salida.';
-- Un sitio por tipo y club, sin distinguir mayúsculas ni espacios de más. También sirve de índice de `club_id`.
create unique index paradas_del_club_unica on public.paradas_del_club (club_id, tipo, lower(btrim(sitio)));

alter table public.paradas_del_club enable row level security;
grant select, delete on public.paradas_del_club to authenticated;
create policy "las ve quien prepara salidas" on public.paradas_del_club for select to authenticated
  using (club_id = any ((select private.clubes_con('salidas.organizar'))::uuid[])
      or club_id = any ((select private.clubes_con('salidas.proponer'))::uuid[]));
create policy "las quita quien organiza salidas" on public.paradas_del_club for delete to authenticated
  using (club_id = any ((select private.clubes_con('salidas.organizar'))::uuid[]));

create trigger zz_registro_admin after delete on public.paradas_del_club
  for each row execute function private.anotar_admin_en_club('paradas del club', 'salidas.organizar');

-- ---------------------------------------------------------------------------------------------- Apuntarlas solas
-- Al crear una salida o cambiar sus paradas: cada sitio escrito que no estuviera ya en esta salida suma una vez (si
-- ya estaba en la lista del club) o entra nuevo (si caben). Va después de `a1_paradas_validas`, que ya ha mirado la forma.
create function private.apuntar_paradas_del_club() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_parada record;
  v_cuantas int;
begin
  -- Una a la vez por club, para que el tope de 100 no se salte con dos salidas guardadas a la vez.
  perform pg_advisory_xact_lock(hashtextextended('paradas_del_club:' || new.club_id::text, 0));
  for v_parada in
    select distinct on (e ->> 'tipo', lower(btrim(e ->> 'sitio'))) e ->> 'tipo' as tipo, btrim(e ->> 'sitio') as sitio
    from jsonb_array_elements(coalesce(new.paradas, '[]')) e
    where jsonb_typeof(e -> 'sitio') = 'string' and btrim(e ->> 'sitio') <> ''
  loop
    -- Al editar, lo que ya estaba en esta salida no cuenta otra vez.
    if tg_op = 'UPDATE' and exists (
      select 1 from jsonb_array_elements(coalesce(old.paradas, '[]')) o
      where o ->> 'tipo' = v_parada.tipo and lower(btrim(o ->> 'sitio')) = lower(v_parada.sitio)
    ) then
      continue;
    end if;
    update public.paradas_del_club p set veces = p.veces + 1, ultima = now()
    where p.club_id = new.club_id and p.tipo = v_parada.tipo and lower(btrim(p.sitio)) = lower(v_parada.sitio);
    if not found then
      select count(*) into v_cuantas from public.paradas_del_club p where p.club_id = new.club_id;
      if v_cuantas < 100 then
        insert into public.paradas_del_club (club_id, tipo, sitio) values (new.club_id, v_parada.tipo, v_parada.sitio);
      end if;
    end if;
  end loop;
  return null;
end
$$;
revoke all on function private.apuntar_paradas_del_club() from public, anon, authenticated;

create trigger a2_paradas_del_club after insert or update of paradas on public.salidas
  for each row execute function private.apuntar_paradas_del_club();

-- Las paradas que ya tenían las salidas de antes también entran (las más usadas, hasta 100 por club).
insert into public.paradas_del_club (club_id, tipo, sitio, veces, ultima)
select club_id, tipo, sitio, veces, ultima
from (
  select s.club_id, e ->> 'tipo' as tipo, min(btrim(e ->> 'sitio')) as sitio, count(distinct s.id)::int as veces, max(s.fecha) as ultima,
         row_number() over (partition by s.club_id order by count(distinct s.id) desc, max(s.fecha) desc) as n
  from public.salidas s, jsonb_array_elements(s.paradas) e
  where jsonb_typeof(e -> 'sitio') = 'string' and btrim(e ->> 'sitio') <> ''
  group by s.club_id, e ->> 'tipo', lower(btrim(e ->> 'sitio'))
) t
where n <= 100;
