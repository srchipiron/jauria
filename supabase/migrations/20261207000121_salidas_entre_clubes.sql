-- Migración 121: salidas entre clubes y calendario de concentraciones (compendio de los estudios, punto 14).
--
-- Quien organiza una salida oficial invita a otros clubes de Jauría (como mucho 10 por salida). Quien organiza salidas
-- en el club invitado dice «vamos» o «esta vez no». Si van, su gente la ve en su app («Con otros clubes») y se apunta
-- con un toque: va como una inscripción con su cuenta y su club de origen, así que cuenta en las plazas, le sale a quien
-- organiza y, si hay precio, se paga como cualquier inscrito. No da puntos en el club que organiza (no es socio) ni en
-- el suyo (no la organiza su club).
--
-- Las invitaciones (`private.salida_clubes`) y de qué club viene cada inscripción (`private.visitas`) viven en el
-- esquema privado y se usan solo por funciones. En `public` crearían un segundo camino entre `salidas` (o
-- `inscripciones`) y `clubes`, y todas las consultas de la app que piden «la salida con su club» dejarían de saber cuál
-- usar (PGRST201).
--
-- Funciones (todas comprueban quién llama):
--   `invitar_club(salida, club)`, `quitar_invitacion(salida, club)`: quien organiza la salida.
--   `responder_invitacion(club, salida, vamos)`: quien organiza salidas en el club invitado.
--   `invitados_de_salida(salida)`: para quien organiza la salida, cada club con su respuesta y quién viene de allí.
--   `salidas_conjuntas(club)`: lo que ve la gente de un club (invitaciones y salidas a las que van).
--   `ir_de_visita(club, salida, voy)`: apuntarse o borrarse.
--   `clubes_para_invitar(salida, texto)`: los clubes que se pueden invitar (activos y no privados).
--
-- El calendario de concentraciones (`/concentraciones`, pública) son las salidas abiertas y oficiales con inscripción
-- de todos los clubes: no hace falta nada nuevo en la base de datos.
--
-- Errores nuevos:
--   JAU129  Solo quien organiza salidas invita a otro club, y solo a una salida oficial que aún no ha pasado.
--   JAU130  Como mucho 10 clubes invitados por salida (y no el propio).
--   JAU131  Esa salida no está abierta a tu club (no os han invitado o no habéis dicho que vais).
--   JAU132  Solo quien organiza salidas en el club invitado contesta a la invitación.

create table private.salida_clubes (
  salida_id uuid not null references public.salidas (id) on delete cascade,
  club_id uuid not null references public.clubes (id) on delete cascade,
  anfitrion_id uuid not null references public.clubes (id) on delete cascade,
  estado text not null default 'invitado' check (estado in ('invitado', 'acepta', 'rechaza')),
  invitada_por uuid references public.perfiles (id) on delete set null,
  creada_en timestamptz not null default now(),
  respondida_en timestamptz,
  primary key (salida_id, club_id),
  check (club_id <> anfitrion_id)
);
comment on table private.salida_clubes is 'Clubes invitados a una salida de otro club y su respuesta. Solo por funciones.';
create index salida_clubes_club_idx on private.salida_clubes (club_id, estado);
create index salida_clubes_anfitrion_idx on private.salida_clubes (anfitrion_id);
create index salida_clubes_invitada_por_idx on private.salida_clubes (invitada_por);

-- De qué club invitado viene cada inscripción «de visita».
create table private.visitas (
  inscripcion_id uuid primary key references public.inscripciones (id) on delete cascade,
  salida_id uuid not null references public.salidas (id) on delete cascade,
  club_id uuid not null references public.clubes (id) on delete cascade
);
comment on table private.visitas is 'Inscripciones de gente de un club invitado (salidas entre clubes). Solo por funciones.';
create index visitas_salida_idx on private.visitas (salida_id, club_id);
create index visitas_club_idx on private.visitas (club_id);

revoke all on private.salida_clubes, private.visitas from public, anon, authenticated;
grant all on private.salida_clubes, private.visitas to service_role;

create trigger zz_registro_admin after insert or update or delete on private.salida_clubes
  for each row execute function private.anotar_admin_en_club('invitación a una salida', 'salidas.organizar');

-- La gente de un club deja de ir (sus inscripciones de visita se borran, salvo las ya pagadas).
create function private.quitar_visitas(p_salida uuid, p_club uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.inscripciones i
  using private.visitas v
  where v.inscripcion_id = i.id and v.salida_id = p_salida and v.club_id = p_club and not i.pagada
$$;
revoke execute on function private.quitar_visitas(uuid, uuid) from public, anon, authenticated;

create function public.invitar_club(p_salida uuid, p_club uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_s public.salidas;
begin
  select * into v_s from public.salidas s where s.id = p_salida;
  if v_s.id is null or not private.puede('salidas.organizar', v_s.club_id) or not v_s.oficial
     or v_s.estado <> 'programada' or v_s.fecha < now() then
    raise exception 'Solo quien organiza salidas invita a otro club, y solo a una salida oficial que aún no ha pasado.' using hint = 'JAU129';
  end if;
  perform pg_advisory_xact_lock(hashtext('salida_clubes:' || p_salida::text));
  if p_club = v_s.club_id
     or not exists (select 1 from public.clubes c where c.id = p_club and c.activo)
     or (select count(*) from private.salida_clubes x where x.salida_id = p_salida) >= 10 then
    raise exception 'Como mucho 10 clubes invitados por salida, y no el propio.' using hint = 'JAU130';
  end if;
  insert into private.salida_clubes (salida_id, club_id, anfitrion_id, invitada_por)
  values (p_salida, p_club, v_s.club_id, (select auth.uid()))
  on conflict (salida_id, club_id) do nothing;
end
$$;

create function public.quitar_invitacion(p_salida uuid, p_club uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.salida_clubes x where x.salida_id = p_salida and x.club_id = p_club
                   and (private.puede('salidas.organizar', x.anfitrion_id))) then
    raise exception 'Solo quien organiza salidas invita a otro club, y solo a una salida oficial que aún no ha pasado.' using hint = 'JAU129';
  end if;
  perform private.quitar_visitas(p_salida, p_club);
  delete from private.salida_clubes x where x.salida_id = p_salida and x.club_id = p_club;
end
$$;

create function public.responder_invitacion(p_club uuid, p_salida uuid, p_vamos boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.puede('salidas.organizar', p_club)
     or not exists (select 1 from private.salida_clubes x where x.salida_id = p_salida and x.club_id = p_club) then
    raise exception 'Solo quien organiza salidas en el club invitado contesta a la invitación.' using hint = 'JAU132';
  end if;
  update private.salida_clubes x
     set estado = case when p_vamos then 'acepta' else 'rechaza' end, respondida_en = now()
   where x.salida_id = p_salida and x.club_id = p_club;
  if not p_vamos then
    perform private.quitar_visitas(p_salida, p_club);
  end if;
end
$$;

-- Para quien organiza la salida: cada club invitado, su respuesta y quién viene de allí.
create function public.invitados_de_salida(p_salida uuid)
returns table (club_id uuid, nombre text, estado text, vienen text[])
language sql stable security definer set search_path = '' as $$
  select x.club_id, c.nombre, x.estado,
         coalesce((select array_agg(i.nombre order by i.creada_en)
                   from private.visitas v join public.inscripciones i on i.id = v.inscripcion_id
                   where v.salida_id = x.salida_id and v.club_id = x.club_id), '{}')
  from private.salida_clubes x
  join public.clubes c on c.id = x.club_id
  where x.salida_id = p_salida and private.puede('salidas.organizar', x.anfitrion_id)
  order by x.creada_en
$$;

-- Lo que ve la gente de un club: invitaciones (quien organiza) y salidas a las que van que no han pasado.
create function public.salidas_conjuntas(p_club uuid)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', s.id, 'titulo', s.titulo, 'fecha', s.fecha, 'punto_encuentro', s.punto_encuentro,
           'encuentro_lat', s.encuentro_lat, 'encuentro_lon', s.encuentro_lon, 'ruta', s.ruta, 'ruta_km', s.ruta_km,
           'descripcion', s.descripcion, 'plazas', s.plazas, 'estado', s.estado,
           'precio', case when s.inscripcion then s.inscripcion_precio end, 'pago', case when s.inscripcion then s.inscripcion_pago end,
           'invitacion', x.estado,
           'anfitrion', jsonb_build_object('nombre', c.nombre, 'slug', c.slug, 'color', c.color, 'logo', c.logo_ruta),
           'van', (select count(*) from private.visitas v where v.salida_id = s.id and v.club_id = p_club),
           'ocupadas', case when s.plazas is null then null else private.plazas_ocupadas(s.id) end,
           'voy', exists (select 1 from public.inscripciones i where i.salida_id = s.id and i.usuario_id = (select auth.uid())))
         order by s.fecha), '[]'::jsonb)
  from private.salida_clubes x
  join public.salidas s on s.id = x.salida_id
  join public.clubes c on c.id = x.anfitrion_id
  where x.club_id = p_club and s.fecha > now() - interval '12 hours' and s.estado <> 'cancelada'
    and ((x.estado = 'acepta' and private.puede('salidas.apuntarse', p_club))
         or (x.estado = 'invitado' and private.puede('salidas.organizar', p_club)))
$$;

-- Apuntarse (o borrarse) a una salida de otro club, desde el club invitado.
create function public.ir_de_visita(p_club uuid, p_salida uuid, p_voy boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_s public.salidas;
  v_id uuid;
begin
  if v_yo is null or not private.puede('salidas.apuntarse', p_club)
     or not exists (select 1 from private.salida_clubes x where x.salida_id = p_salida and x.club_id = p_club and x.estado = 'acepta') then
    raise exception 'Esa salida no está abierta a tu club.' using hint = 'JAU131';
  end if;
  select * into v_s from public.salidas s where s.id = p_salida;
  if not p_voy then
    delete from public.inscripciones i using private.visitas v
    where v.inscripcion_id = i.id and v.salida_id = p_salida and i.usuario_id = v_yo and not i.pagada;
    return;
  end if;
  if v_s.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if v_s.fecha < now() then
    raise exception 'La salida ya ha pasado.' using hint = 'JAU022';
  end if;
  if exists (select 1 from public.inscripciones i where i.salida_id = p_salida and i.usuario_id = v_yo) then
    return;
  end if;
  perform pg_advisory_xact_lock(hashtext('plazas:' || p_salida::text));
  if (v_s.plazas is not null and private.plazas_ocupadas(p_salida) >= v_s.plazas)
     or (v_s.inscripcion and v_s.inscripcion_plazas is not null
         and coalesce((select sum(1 + i.acompanantes) from public.inscripciones i where i.salida_id = p_salida), 0) >= v_s.inscripcion_plazas) then
    raise exception 'No quedan plazas en esta salida.' using hint = 'JAU020';
  end if;
  insert into public.inscripciones (salida_id, club_id, usuario_id, nombre, club_de_origen, moto)
  select p_salida, v_s.club_id, v_yo, p.nombre, c.nombre,
         (select m.nombre from public.motos m where m.usuario_id = v_yo order by m.principal desc, m.creado_en limit 1)
  from public.perfiles p, public.clubes c
  where p.id = v_yo and c.id = p_club
  returning id into v_id;
  insert into private.visitas (inscripcion_id, salida_id, club_id) values (v_id, p_salida, p_club);
end
$$;

-- Los clubes que se pueden invitar a una salida: activos, no privados, no el propio. Con un texto, los que lo llevan.
create function public.clubes_para_invitar(p_salida uuid, p_texto text default null)
returns table (id uuid, nombre text, tipo text, provincia text, localidad text, estado text)
language sql stable security definer set search_path = '' as $$
  select c.id, c.nombre, c.tipo::text, c.provincia, c.localidad, x.estado
  from public.salidas s
  join public.clubes c on c.id <> s.club_id and c.activo and not c.privado
  left join private.salida_clubes x on x.salida_id = s.id and x.club_id = c.id
  where s.id = p_salida and private.puede('salidas.organizar', s.club_id)
    and (x.estado is not null or nullif(btrim(coalesce(p_texto, '')), '') is null
         or c.nombre ilike '%' || btrim(p_texto) || '%' or coalesce(c.localidad, '') ilike '%' || btrim(p_texto) || '%'
         or coalesce(c.provincia, '') ilike '%' || btrim(p_texto) || '%')
  order by x.estado is null, c.nombre
  limit 30
$$;

-- Cuántas invitaciones esperan respuesta en un club (para «Te espera» de su panel).
create function public.invitaciones_sin_contestar(p_club uuid)
returns int
language sql stable security definer set search_path = '' as $$
  select case when private.puede('salidas.organizar', p_club)
              then (select count(*)::int from private.salida_clubes x join public.salidas s on s.id = x.salida_id
                    where x.club_id = p_club and x.estado = 'invitado' and s.fecha > now() and s.estado <> 'cancelada')
              else 0 end
$$;

revoke execute on function public.invitar_club(uuid, uuid), public.quitar_invitacion(uuid, uuid),
  public.responder_invitacion(uuid, uuid, boolean), public.invitados_de_salida(uuid), public.salidas_conjuntas(uuid),
  public.ir_de_visita(uuid, uuid, boolean), public.clubes_para_invitar(uuid, text), public.invitaciones_sin_contestar(uuid)
  from public, anon;
grant execute on function public.invitar_club(uuid, uuid), public.quitar_invitacion(uuid, uuid),
  public.responder_invitacion(uuid, uuid, boolean), public.invitados_de_salida(uuid), public.salidas_conjuntas(uuid),
  public.ir_de_visita(uuid, uuid, boolean), public.clubes_para_invitar(uuid, text), public.invitaciones_sin_contestar(uuid)
  to authenticated;
