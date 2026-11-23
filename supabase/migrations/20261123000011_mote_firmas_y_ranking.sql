-- Jauría · mote, quién firma cada noticia y ranking de salidas.

-- ---------------------------------------------------------------------------------------------
-- Mote: cómo le llaman en el club. Si lo tiene, es lo que se enseña en vez del nombre.
-- ---------------------------------------------------------------------------------------------
alter table public.perfiles
  add column mote text check (btrim(mote) <> '' and length(mote) <= 40);
comment on column public.perfiles.mote is 'Cómo le llaman en el club. Si está puesto, se enseña por delante del nombre.';

-- La ficha del socio lleva también el mote (cambia lo que devuelve: hay que crearla de nuevo).
drop function public.ficha_socio(uuid, uuid);
create function public.ficha_socio(p_club uuid, p_usuario uuid)
returns table (
  usuario_id uuid, nombre text, mote text, moto text, moto_tipo public.tipo_moto, localidad text, sobre_mi text,
  foto_ruta text, moto_foto_ruta text,
  rol public.rol_club, cargo text, alta_en timestamptz,
  telefono text, emergencia_nombre text, emergencia_telefono text, ve_reservado boolean
)
language sql stable security definer set search_path = '' as $$
  with quien_mira as (
    select private.puede('privado.ver', p_club) as ve_el_club,
           (p_usuario = (select auth.uid())
            or private.puede('socios.gestionar', p_club)
            or private.puede('salidas.organizar', p_club)) as ve_reservado
  )
  select p.id, p.nombre, p.mote, p.moto, p.moto_tipo, p.localidad, p.sobre_mi, p.foto_ruta, p.moto_foto_ruta,
         m.rol, m.cargo, m.alta_en,
         case when q.ve_reservado or r.telefono_visible then r.telefono end,
         case when q.ve_reservado then r.emergencia_nombre end,
         case when q.ve_reservado then r.emergencia_telefono end,
         q.ve_reservado
  from public.miembros m
  join public.perfiles p on p.id = m.usuario_id
  left join public.perfiles_reservados r on r.usuario_id = p.id
  cross join quien_mira q
  where m.club_id = p_club and m.usuario_id = p_usuario and m.activo
    and (q.ve_el_club or p_usuario = (select auth.uid()))
$$;
revoke execute on function public.ficha_socio(uuid, uuid) from public, anon;
grant execute on function public.ficha_socio(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Noticias: quién la publicó y quién la tocó por última vez
-- ---------------------------------------------------------------------------------------------
alter table public.noticias
  add column editada_por uuid references public.perfiles (id) on delete set null,
  add column editada_en timestamptz;
comment on column public.noticias.editada_por is 'Quién cambió por última vez el título, el texto, las fotos o quién la ve. Lo pone la base de datos.';

create function private.noticias_edicion()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- Con sesión de usuario: el autor no se cambia, y la firma de la edición la pone la base de datos.
  if (select auth.uid()) is not null then
    new.autor_id := old.autor_id;
    if (new.titulo, new.cuerpo, new.visibilidad, new.fotos) is distinct from (old.titulo, old.cuerpo, old.visibilidad, old.fotos) then
      new.editada_por := (select auth.uid());
      new.editada_en := now();
    else
      new.editada_por := old.editada_por;
      new.editada_en := old.editada_en;
    end if;
  end if;
  return new;
end
$$;
create trigger c_edicion before update on public.noticias for each row execute function private.noticias_edicion();

-- Las firmas de una noticia, con el nombre que se enseña (el mote si lo hay). Para cualquier miembro del club
-- que pueda ver esa noticia; fuera del club no se dan nombres de socios.
create function public.noticia_firmas(p_noticia uuid)
returns table (autor text, editor text, editada_en timestamptz)
language sql stable security definer set search_path = '' as $$
  select coalesce(a.mote, a.nombre), coalesce(e.mote, e.nombre), n.editada_en
  from public.noticias n
  left join public.perfiles a on a.id = n.autor_id
  left join public.perfiles e on e.id = n.editada_por
  where n.id = p_noticia
    and n.club_id = any (private.mis_clubes())
    and (n.visibilidad = 'publica' or private.puede('privado.ver', n.club_id))
$$;
revoke execute on function public.noticia_firmas(uuid) from public, anon;
grant execute on function public.noticia_firmas(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Ranking: quién va más a las salidas
-- ---------------------------------------------------------------------------------------------
-- Cuentan las salidas ya celebradas (no canceladas) a las que cada socio estaba apuntado.
-- Puntos: 10 por salida y 1 por cada 10 km de ruta. `p_anio` nulo: desde siempre.
-- De momento «ir» es estar apuntado: cuando se pase lista, contará la lista.
create function public.ranking_de_salidas(p_club uuid, p_anio int default null)
returns table (
  usuario_id uuid, nombre text, mote text, foto_ruta text, moto_tipo public.tipo_moto,
  salidas int, km numeric, puntos int
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nombre, p.mote, p.foto_ruta, p.moto_tipo,
         count(*)::int,
         coalesce(sum(s.ruta_km), 0),
         (count(*) * 10 + floor(coalesce(sum(s.ruta_km), 0) / 10))::int
  from public.asistencias a
  join public.salidas s on s.id = a.salida_id
  join public.miembros m on m.club_id = s.club_id and m.usuario_id = a.usuario_id and m.activo
  join public.perfiles p on p.id = a.usuario_id
  where s.club_id = p_club
    and private.puede('privado.ver', p_club)
    and s.estado = 'programada'
    and s.fecha < now()
    and (p_anio is null or extract(year from s.fecha at time zone 'Europe/Madrid') = p_anio)
  group by p.id, p.nombre, p.mote, p.foto_ruta, p.moto_tipo
  order by 8 desc, 6 desc, coalesce(p.mote, p.nombre)
$$;
revoke execute on function public.ranking_de_salidas(uuid, int) from public, anon;
grant execute on function public.ranking_de_salidas(uuid, int) to authenticated;
