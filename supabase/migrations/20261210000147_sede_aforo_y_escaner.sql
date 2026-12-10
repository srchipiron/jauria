-- Jauría · aforo de la sede y código de barras en la nevera (10/12/2026). Javi, tras ver lo que se había dejado
-- fuera para no complicar: «Metelo». Sigue siendo de un toque.
--
-- SEDE: con la sede abierta, cada uno toca «Estoy en la sede» al llegar y «Me voy» al irse; todos ven quién está
-- dentro. Si el club pone un aforo (`clubes.sede_aforo`), cuando se llena no deja entrar a más. La junta puede apuntar
-- a alguien que no lleva el móvil (o sacarlo) y «Vaciar» la lista. Al cerrarse la sede (a mano o sola) salen todos.
-- Se guarda con las aperturas (un año).
--
-- NEVERA: cada producto puede llevar su código de barras. En móviles que saben leerlo (Android con Chrome), «Escanear»
-- abre la cámara: apuntas a la lata y queda apuntada. Tocar la foto sigue valiendo para todos.
--
-- Errores nuevos (HINT):
--   JAU153  La sede está cerrada o llena, o el aforo no está bien

-- ============================================================================================== SEDE: quién está
alter table public.clubes add column sede_aforo int check (sede_aforo between 1 and 1000);
comment on column public.clubes.sede_aforo is 'Cuántos caben en la sede a la vez (null: sin límite).';
grant select (sede_aforo) on public.clubes to anon;

create table public.sede_presencias (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  apertura_id uuid not null references public.sede_aperturas (id) on delete cascade,
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  entro_en timestamptz not null default now(),
  salio_en timestamptz,
  apuntada_por uuid references public.perfiles (id) on delete set null
);
comment on table public.sede_presencias is 'Quién ha estado en la sede en cada apertura (solo por sede_entrar y sede_salir). La ven los del club.';
create unique index sede_presencias_dentro_idx on public.sede_presencias (apertura_id, usuario_id) where salio_en is null;
create index sede_presencias_club_idx on public.sede_presencias (club_id, entro_en desc);
create index sede_presencias_usuario_idx on public.sede_presencias (usuario_id);
create index sede_presencias_apuntada_por_idx on public.sede_presencias (apuntada_por);

alter table public.sede_presencias enable row level security;
grant select on public.sede_presencias to authenticated;
create policy "las ven los del club" on public.sede_presencias for select to authenticated
  using (club_id = any ((select private.clubes_con('privado.ver'))::uuid[]) or (select private.es_admin()));

-- Al cerrarse la apertura (a mano o sola), salen todos a esa hora.
create function private.sede_salen_todos()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.cerrada_en is not null and old.cerrada_en is null then
    update public.sede_presencias set salio_en = new.cerrada_en where apertura_id = new.id and salio_en is null;
  end if;
  return null;
end
$$;
revoke all on function private.sede_salen_todos() from public;
create trigger zz_salen_todos after update of cerrada_en on public.sede_aperturas
  for each row execute function private.sede_salen_todos();

-- «Estoy en la sede» (o, la junta, apuntar a otro). Con aforo lleno, no.
create function public.sede_entrar(p_club uuid, p_usuario uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_quien uuid := coalesce(p_usuario, (select auth.uid()));
  v_ap uuid;
  v_aforo int;
begin
  perform private.sede_exigir(p_club);
  if v_quien <> v_yo and not private.puede('socios.gestionar', p_club) then
    raise exception 'Solo la junta apunta a otros.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.miembros m where m.club_id = p_club and m.usuario_id = v_quien and m.activo) then
    raise exception 'Esa persona no es del club.' using errcode = '42501';
  end if;
  select a.id into v_ap from public.sede_aperturas a where a.club_id = p_club and a.cerrada_en is null for update;
  if v_ap is null then
    raise exception 'La sede está cerrada.' using hint = 'JAU153';
  end if;
  if exists (select 1 from public.sede_presencias p where p.apertura_id = v_ap and p.usuario_id = v_quien and p.salio_en is null) then
    return;
  end if;
  select c.sede_aforo into v_aforo from public.clubes c where c.id = p_club;
  if v_aforo is not null and (select count(*) from public.sede_presencias p where p.apertura_id = v_ap and p.salio_en is null) >= v_aforo then
    raise exception 'La sede está llena (caben %).', v_aforo using hint = 'JAU153';
  end if;
  insert into public.sede_presencias (club_id, apertura_id, usuario_id, apuntada_por)
  values (p_club, v_ap, v_quien, case when v_quien <> v_yo then v_yo end);
end
$$;
revoke all on function public.sede_entrar(uuid, uuid) from public, anon;
grant execute on function public.sede_entrar(uuid, uuid) to authenticated;

-- «Me voy» (o, la junta, sacar a otro).
create function public.sede_salir(p_club uuid, p_usuario uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_quien uuid := coalesce(p_usuario, (select auth.uid()));
begin
  perform private.sede_exigir(p_club);
  if v_quien <> (select auth.uid()) and not private.puede('socios.gestionar', p_club) then
    raise exception 'Solo la junta saca a otros.' using errcode = '42501';
  end if;
  update public.sede_presencias set salio_en = now() where club_id = p_club and usuario_id = v_quien and salio_en is null;
end
$$;
revoke all on function public.sede_salir(uuid, uuid) from public, anon;
grant execute on function public.sede_salir(uuid, uuid) to authenticated;

-- «Vaciar»: la junta pone a cero la lista de dentro (si alguien se fue sin tocar «Me voy»).
create function public.sede_vaciar(p_club uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.sede_exigir(p_club);
  if not private.puede('socios.gestionar', p_club) then
    raise exception 'Solo la junta vacía la lista.' using errcode = '42501';
  end if;
  update public.sede_presencias set salio_en = now() where club_id = p_club and salio_en is null;
end
$$;
revoke all on function public.sede_vaciar(uuid) from public, anon;
grant execute on function public.sede_vaciar(uuid) to authenticated;

-- El aforo lo pone la junta (null: sin límite).
create function public.sede_poner_aforo(p_club uuid, p_aforo int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.sede_exigir(p_club);
  if not private.puede('socios.gestionar', p_club) then
    raise exception 'Solo la junta pone el aforo.' using errcode = '42501';
  end if;
  if p_aforo is not null and p_aforo not between 1 and 1000 then
    raise exception 'El aforo, de 1 a 1.000 (o vacío, sin límite).' using hint = 'JAU153';
  end if;
  update public.clubes set sede_aforo = p_aforo where id = p_club;
end
$$;
revoke all on function public.sede_poner_aforo(uuid, int) from public, anon;
grant execute on function public.sede_poner_aforo(uuid, int) to authenticated;

-- ============================================================================================== NEVERA: código de barras
alter table public.nevera_productos add column codigo text check (codigo ~ '^[0-9A-Za-z-]{4,32}$');
comment on column public.nevera_productos.codigo is 'Código de barras del producto (para «Escanear»).';
create unique index nevera_productos_codigo_idx on public.nevera_productos (club_id, codigo) where codigo is not null;
grant insert (codigo) on public.nevera_productos to authenticated;
grant update (codigo) on public.nevera_productos to authenticated;

-- ============================================================================================== Llévate tus datos
create or replace function public.mis_datos()
returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.mis_datos_base() || jsonb_build_object('antirrobo', coalesce((
    select jsonb_agg(jsonb_build_object('moto', m.nombre, 'bastidor', a.bastidor, 'color', a.color, 'senas', a.senas,
                                        'robada_en', a.robada_en, 'robada_donde', a.robada_donde, 'contacto', a.contacto))
    from public.motos_antirrobo a join public.motos m on m.id = a.moto_id
    where a.usuario_id = (select auth.uid())), '[]'::jsonb))
  || jsonb_build_object('peligros', coalesce((
    select jsonb_agg(jsonb_build_object('club', c.nombre, 'tipo', p.tipo, 'nota', p.nota, 'lat', p.lat, 'lon', p.lon,
                                        'foto', p.foto, 'creado_en', p.creado_en, 'caduca_en', p.caduca_en)
                     order by p.creado_en desc)
    from public.peligros p join public.clubes c on c.id = p.club_id
    where p.usuario_id = (select auth.uid())), '[]'::jsonb))
  || jsonb_build_object('sede', coalesce((
    select jsonb_agg(jsonb_build_object('club', c.nombre, 'abierta_en', a.abierta_en,
                                        'cerrada_en', case when a.cerrada_por = (select auth.uid()) then a.cerrada_en end)
                     order by a.abierta_en desc)
    from public.sede_aperturas a join public.clubes c on c.id = a.club_id
    where a.abierta_por = (select auth.uid()) or a.cerrada_por = (select auth.uid())), '[]'::jsonb))
  || jsonb_build_object('nevera', coalesce((
    select jsonb_agg(jsonb_build_object('club', c.nombre, 'producto', n.nombre, 'cantidad', n.cantidad,
                                        'euros', round(n.precio_centimos * n.cantidad / 100.0, 2), 'cuando', n.creado_en,
                                        'pagado_en', n.pagado_en)
                     order by n.creado_en desc)
    from public.nevera_consumos n join public.clubes c on c.id = n.club_id
    where n.usuario_id = (select auth.uid())), '[]'::jsonb))
  || jsonb_build_object('faltas', coalesce((
    select jsonb_agg(jsonb_build_object('club', c.nombre, 'norma', f.norma_numero || '. ' || f.norma_texto, 'puntos', f.puntos,
                                        'nota', f.nota, 'puesta_en', f.puesta_en, 'caduca_en', f.caduca_en,
                                        'mi_version', f.version)
                     order by f.puesta_en desc)
    from public.faltas f join public.clubes c on c.id = f.club_id
    where f.usuario_id = (select auth.uid())), '[]'::jsonb))
  || jsonb_build_object('buzon', coalesce((
    select jsonb_agg(jsonb_build_object('club', c.nombre, 'texto', b.texto, 'para', b.para, 'enviado_en', b.creado_en,
                                        'respuesta', b.respuesta)
                     order by b.creado_en desc)
    from public.buzon b join public.clubes c on c.id = b.club_id
    where b.autor_id = (select auth.uid())), '[]'::jsonb))
  || jsonb_build_object('en_la_sede', coalesce((
    select jsonb_agg(jsonb_build_object('club', c.nombre, 'entro_en', p.entro_en, 'salio_en', p.salio_en) order by p.entro_en desc)
    from public.sede_presencias p join public.clubes c on c.id = p.club_id
    where p.usuario_id = (select auth.uid())), '[]'::jsonb))
$$;
revoke execute on function public.mis_datos() from public, anon;
grant execute on function public.mis_datos() to authenticated;
