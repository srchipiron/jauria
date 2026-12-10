-- Jauría · normas del club con puntos en el carné y buzón anónimo para la junta (10/12/2026; pedido de Javi a
-- partir de lo que le enseñó otro club). Todo sencillo: lo usa gente con poca maña con el móvil.
--
-- NORMAS (`clubes.normas_activas`): la junta escribe las normas numeradas y cuántos puntos quita saltarse cada una.
-- Cada uno empieza con los puntos del club (`clubes.puntos_carne`, 15 si no se cambia) y los ve en su carné y en
-- «Normas» (solo él y la junta). La junta apunta una falta eligiendo persona y norma; al afectado le llega un aviso en
-- la app. Los puntos vuelven solos al año. La junta puede quitar una falta (si se equivocó o lo perdona).
-- Cada uno toca «Las he leído» (y otra vez si la junta las cambia: le sale el aviso) y puede dar su versión de una
-- falta suya, que le llega a la junta.
--
-- BUZÓN (`clubes.buzon_activo`): cualquiera del club escribe a la junta (o solo a la presidencia) sin que se sepa
-- quién es. Se guarda quién lo envía solo para que vea la respuesta y para frenar abusos (como mucho 5 al día), pero
-- la junta no puede verlo: esa columna no se deja leer a nadie. Sin fotos: una foto deja rastro de quién la subió.
-- La junta contesta (una respuesta) y a quien lo envió le llega aviso en la app.
--
-- Errores nuevos (HINT):
--   JAU149  La norma no está bien (texto, número o puntos)
--   JAU150  La falta no se puede poner (no es del club, norma de otro club, o a uno mismo)
--   JAU151  El mensaje del buzón no está bien (vacío, largo o ya van 5 hoy)
--   JAU152  La versión de una falta no se puede dar (no es tuya, ya no cuenta, vacía o larga)

alter table public.clubes
  add column normas_activas boolean not null default false,
  add column puntos_carne int not null default 15 check (puntos_carne between 1 and 100),
  add column buzon_activo boolean not null default false,
  add column normas_cambiadas_en timestamptz;
comment on column public.clubes.normas_activas is 'El club usa «Normas»: normas numeradas con puntos que se quitan en el carné.';
comment on column public.clubes.puntos_carne is 'Con cuántos puntos empieza cada uno en el carné (si el club usa normas).';
comment on column public.clubes.normas_cambiadas_en is 'Última vez que la junta tocó las normas: quien las aceptó antes tiene que volver a leerlas.';
comment on column public.clubes.buzon_activo is 'El club usa el buzón anónimo para escribir a la junta.';
grant select (normas_activas, puntos_carne, buzon_activo) on public.clubes to anon;

-- ============================================================================================== NORMAS
create table public.normas (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  numero int not null check (numero between 1 and 999),
  texto text not null check (char_length(texto) between 1 and 1000),
  puntos int not null default 0 check (puntos between 0 and 100),
  creado_en timestamptz not null default now()
);
comment on table public.normas is 'Las normas del club, numeradas, y cuántos puntos quita saltarse cada una. Las pone la junta.';
create index normas_club_idx on public.normas (club_id, numero);

create function private.normas_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.club_id <> old.club_id then
    raise exception 'Una norma no pasa a otro club.' using hint = 'JAU010';
  end if;
  new.texto := btrim(coalesce(new.texto, ''));
  if new.texto = '' or char_length(new.texto) > 1000 or new.numero is null or new.numero not between 1 and 999
     or new.puntos is null or new.puntos not between 0 and 100 then
    raise exception 'La norma no está bien: escríbela (1.000 letras como mucho), con su número y de 0 a 100 puntos.' using hint = 'JAU149';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.normas n where n.club_id = new.club_id) >= 100 then
    raise exception 'Ya hay 100 normas: junta alguna.' using hint = 'JAU149';
  end if;
  return new;
end
$$;
revoke all on function private.normas_reglas() from public;
create trigger a_reglas before insert or update on public.normas for each row execute function private.normas_reglas();

alter table public.normas enable row level security;
grant select, delete on public.normas to authenticated;
grant insert (club_id, numero, texto, puntos) on public.normas to authenticated;
grant update (numero, texto, puntos) on public.normas to authenticated;
create policy "las ven los del club" on public.normas for select to authenticated
  using (club_id = any ((select private.clubes_con('privado.ver'))::uuid[]) or (select private.es_admin()));
create policy "las pone la junta" on public.normas for insert to authenticated
  with check (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));
create policy "las cambia la junta" on public.normas for update to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]))
  with check (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));
create policy "las quita la junta" on public.normas for delete to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));
create trigger zz_registro_admin after insert or update or delete on public.normas
  for each row execute function private.anotar_admin_en_club('norma del club', 'socios.gestionar');

-- Al tocar las normas, hay que volver a leerlas.
create function private.normas_cambiadas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.clubes set normas_cambiadas_en = clock_timestamp()
  where id in (select club_id from nuevas union select club_id from viejas);
  return null;
end
$$;
revoke all on function private.normas_cambiadas() from public;
create function private.normas_cambiadas_borrar()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.clubes set normas_cambiadas_en = clock_timestamp() where id in (select club_id from viejas);
  return null;
end
$$;
revoke all on function private.normas_cambiadas_borrar() from public;
create function private.normas_cambiadas_poner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.clubes set normas_cambiadas_en = clock_timestamp() where id in (select club_id from nuevas);
  return null;
end
$$;
revoke all on function private.normas_cambiadas_poner() from public;
create trigger zz_cambiadas_insert after insert on public.normas referencing new table as nuevas
  for each statement execute function private.normas_cambiadas_poner();
create trigger zz_cambiadas_update after update on public.normas referencing new table as nuevas old table as viejas
  for each statement execute function private.normas_cambiadas();
create trigger zz_cambiadas_delete after delete on public.normas referencing old table as viejas
  for each statement execute function private.normas_cambiadas_borrar();

-- «Las he leído»: cuándo las aceptó cada uno (si es antes del último cambio, le toca leerlas otra vez).
create table public.normas_aceptadas (
  club_id uuid not null references public.clubes (id) on delete cascade,
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  aceptadas_en timestamptz not null default now(),
  primary key (club_id, usuario_id)
);
comment on table public.normas_aceptadas is 'Cuándo leyó y aceptó cada uno las normas del club (solo por normas_aceptar).';
create index normas_aceptadas_usuario_idx on public.normas_aceptadas (usuario_id);
alter table public.normas_aceptadas enable row level security;
grant select on public.normas_aceptadas to authenticated;
create policy "las mías o la junta" on public.normas_aceptadas for select to authenticated
  using (usuario_id = (select auth.uid()) or club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));

create function public.normas_aceptar(p_club uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.normas_aceptadas (club_id, usuario_id, aceptadas_en)
  select p_club, (select auth.uid()), clock_timestamp()
  where (select auth.uid()) is not null and private.puede('privado.ver', p_club)
    and exists (select 1 from public.clubes c where c.id = p_club and c.normas_activas)
  on conflict (club_id, usuario_id) do update set aceptadas_en = clock_timestamp()
$$;
revoke all on function public.normas_aceptar(uuid) from public, anon;
grant execute on function public.normas_aceptar(uuid) to authenticated;

create table public.faltas (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  norma_id uuid references public.normas (id) on delete set null,
  norma_numero int not null,
  norma_texto text not null,
  puntos int not null check (puntos between 0 and 100),
  nota text check (char_length(nota) <= 500),
  puesta_por uuid references public.perfiles (id) on delete set null,
  puesta_en timestamptz not null default now(),
  caduca_en timestamptz not null default now() + interval '1 year',
  version text check (char_length(version) <= 1000),
  version_en timestamptz
);
comment on table public.faltas is 'Faltas a las normas (solo por poner_falta). Quitan puntos del carné durante un año. Las ve el afectado y la junta.';
create index faltas_club_usuario_idx on public.faltas (club_id, usuario_id, caduca_en);
create index faltas_usuario_idx on public.faltas (usuario_id);
create index faltas_norma_idx on public.faltas (norma_id);
create index faltas_puesta_por_idx on public.faltas (puesta_por);

alter table public.faltas enable row level security;
grant select, delete on public.faltas to authenticated;
create policy "las mías o la junta" on public.faltas for select to authenticated
  using (usuario_id = (select auth.uid()) or club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
         or (select private.es_admin()));
create policy "las quita la junta" on public.faltas for delete to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));
create trigger zz_registro_admin after delete on public.faltas
  for each row execute function private.anotar_admin_en_club('falta quitada', 'socios.gestionar');

-- La junta apunta una falta: persona del club, norma del club y una nota opcional. Copia el número, el texto y los
-- puntos de la norma de ese momento (si luego se cambia la norma, la falta no cambia).
create function public.poner_falta(p_club uuid, p_usuario uuid, p_norma uuid, p_nota text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_n public.normas;
  v_id uuid;
begin
  if not private.puede('socios.gestionar', p_club) then
    raise exception 'Solo la junta apunta faltas.' using errcode = '42501';
  end if;
  select * into v_n from public.normas n where n.id = p_norma and n.club_id = p_club;
  if v_n.id is null or p_usuario is null or p_usuario = (select auth.uid())
     or not exists (select 1 from public.miembros m where m.club_id = p_club and m.usuario_id = p_usuario and m.activo)
     or not exists (select 1 from public.clubes c where c.id = p_club and c.normas_activas) then
    raise exception 'Esa falta no se puede apuntar: elige a alguien del club (que no seas tú) y una norma.' using hint = 'JAU150';
  end if;
  if char_length(coalesce(p_nota, '')) > 500 then
    raise exception 'La nota, de 500 letras como mucho.' using hint = 'JAU150';
  end if;
  insert into public.faltas (club_id, usuario_id, norma_id, norma_numero, norma_texto, puntos, nota, puesta_por)
  values (p_club, p_usuario, v_n.id, v_n.numero, v_n.texto, v_n.puntos, nullif(btrim(p_nota), ''), (select auth.uid()))
  returning id into v_id;
  return v_id;
end
$$;
revoke all on function public.poner_falta(uuid, uuid, uuid, text) from public, anon;
grant execute on function public.poner_falta(uuid, uuid, uuid, text) to authenticated;

-- Los puntos que le quedan a alguien (él mismo o la junta). Null si el club no usa normas o no se puede ver.
create function public.puntos_del_carne(p_club uuid, p_usuario uuid default null)
returns int language sql stable security definer set search_path = '' as $$
  select greatest(0, c.puntos_carne - coalesce((
           select sum(f.puntos) from public.faltas f
           where f.club_id = p_club and f.usuario_id = coalesce(p_usuario, (select auth.uid())) and f.caduca_en > now()), 0))::int
  from public.clubes c
  where c.id = p_club and c.normas_activas
    and (coalesce(p_usuario, (select auth.uid())) = (select auth.uid()) or private.puede('socios.gestionar', p_club))
    and exists (select 1 from public.miembros m where m.club_id = p_club and m.activo
                and m.usuario_id = coalesce(p_usuario, (select auth.uid())))
$$;
revoke all on function public.puntos_del_carne(uuid, uuid) from public, anon;
grant execute on function public.puntos_del_carne(uuid, uuid) to authenticated;

-- Quien tiene la falta da su versión (y la puede cambiar mientras cuente). Le llega a la junta.
create function public.falta_dar_version(p_falta uuid, p_texto text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if btrim(coalesce(p_texto, '')) = '' or char_length(btrim(p_texto)) > 1000 then
    raise exception 'Escribe tu versión (1.000 letras como mucho).' using hint = 'JAU152';
  end if;
  update public.faltas set version = btrim(p_texto), version_en = now()
  where id = p_falta and usuario_id = (select auth.uid()) and caduca_en > now();
  if not found then
    raise exception 'Esa falta ya no se puede contestar.' using hint = 'JAU152';
  end if;
end
$$;
revoke all on function public.falta_dar_version(uuid, text) from public, anon;
grant execute on function public.falta_dar_version(uuid, text) to authenticated;

-- Las faltas pasadas se borran a los dos años (ya no quitan puntos desde el primero).
select cron.schedule('jauria-borrar-faltas', '50 3 * * *',
  $c$delete from public.faltas where caduca_en < now() - interval '1 year'$c$);

-- ============================================================================================== BUZÓN
create table public.buzon (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  autor_id uuid references public.perfiles (id) on delete set null,
  texto text not null check (char_length(texto) between 1 and 2000),
  para text not null default 'junta' check (para in ('junta', 'presidencia')),
  creado_en timestamptz not null default now(),
  respuesta text check (char_length(respuesta) <= 2000),
  respondida_en timestamptz,
  respondida_por uuid references public.perfiles (id) on delete set null
);
comment on table public.buzon is 'Buzón anónimo para la junta. autor_id no lo puede leer nadie (sin grant): solo sirve para enseñarle la respuesta a quien lo envió y frenar abusos.';
comment on column public.buzon.autor_id is 'Quién lo envió. NUNCA dar select de esta columna: el buzón es anónimo.';
create index buzon_club_idx on public.buzon (club_id, creado_en desc);
create index buzon_autor_idx on public.buzon (autor_id, creado_en desc);
create index buzon_respondida_por_idx on public.buzon (respondida_por);

alter table public.buzon enable row level security;
-- Sin autor_id ni respondida_por: ni la junta sabe quién escribe ni quien lo envía sabe quién de la junta contesta.
grant select (id, club_id, texto, para, creado_en, respuesta, respondida_en) on public.buzon to authenticated;

create function private.lee_el_buzon(p_club uuid, p_para text)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.puede('socios.gestionar', p_club)
     and (p_para = 'junta' or exists (select 1 from public.miembros m where m.club_id = p_club and m.usuario_id = (select auth.uid())
                                      and m.activo and m.rol = 'presidente'))
$$;
revoke all on function private.lee_el_buzon(uuid, text) from public, anon;
grant execute on function private.lee_el_buzon(uuid, text) to authenticated;

create policy "lo lee la junta (o la presidencia)" on public.buzon for select to authenticated
  using ((select private.lee_el_buzon(club_id, para)));

-- Escribir (cualquiera del club con buzón encendido, 5 al día como mucho).
create function public.buzon_enviar(p_club uuid, p_texto text, p_para text default 'junta')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_id uuid;
begin
  if v_yo is null or not exists (select 1 from public.miembros m where m.club_id = p_club and m.usuario_id = v_yo and m.activo)
     or not exists (select 1 from public.clubes c where c.id = p_club and c.buzon_activo) then
    raise exception 'El buzón es para la gente del club.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('buzon:' || v_yo::text, 0));
  if btrim(coalesce(p_texto, '')) = '' or char_length(btrim(p_texto)) > 2000 or p_para not in ('junta', 'presidencia') then
    raise exception 'Escribe el mensaje (2.000 letras como mucho).' using hint = 'JAU151';
  end if;
  if (select count(*) from public.buzon b where b.autor_id = v_yo and b.creado_en > now() - interval '1 day') >= 5 then
    raise exception 'Ya has enviado 5 hoy. Mañana puedes enviar más.' using hint = 'JAU151';
  end if;
  insert into public.buzon (club_id, autor_id, texto, para) values (p_club, v_yo, btrim(p_texto), p_para) returning id into v_id;
  return v_id;
end
$$;
revoke all on function public.buzon_enviar(uuid, text, text) from public, anon;
grant execute on function public.buzon_enviar(uuid, text, text) to authenticated;

-- Lo que he enviado yo, con su respuesta.
create function public.buzon_mios(p_club uuid)
returns table (id uuid, texto text, para text, creado_en timestamptz, respuesta text, respondida_en timestamptz)
language sql stable security definer set search_path = '' as $$
  select b.id, b.texto, b.para, b.creado_en, b.respuesta, b.respondida_en
  from public.buzon b where b.club_id = p_club and b.autor_id = (select auth.uid()) and (select auth.uid()) is not null
  order by b.creado_en desc limit 50
$$;
revoke all on function public.buzon_mios(uuid) from public, anon;
grant execute on function public.buzon_mios(uuid) to authenticated;

-- La junta (o la presidencia, si va solo para ella) contesta; se puede cambiar la respuesta.
create function public.buzon_responder(p_mensaje uuid, p_respuesta text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_b public.buzon;
begin
  select * into v_b from public.buzon b where b.id = p_mensaje;
  if v_b.id is null or not private.lee_el_buzon(v_b.club_id, v_b.para) then
    raise exception 'Solo la junta contesta el buzón.' using errcode = '42501';
  end if;
  if btrim(coalesce(p_respuesta, '')) = '' or char_length(btrim(p_respuesta)) > 2000 then
    raise exception 'Escribe la respuesta (2.000 letras como mucho).' using hint = 'JAU151';
  end if;
  update public.buzon set respuesta = btrim(p_respuesta), respondida_en = now(), respondida_por = (select auth.uid())
  where id = v_b.id;
end
$$;
revoke all on function public.buzon_responder(uuid, text) from public, anon;
grant execute on function public.buzon_responder(uuid, text) to authenticated;

-- La junta puede borrar un mensaje (insultos, por ejemplo).
create function public.buzon_borrar(p_mensaje uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.buzon b where b.id = p_mensaje and private.lee_el_buzon(b.club_id, b.para)) then
    raise exception 'Solo la junta borra mensajes del buzón.' using errcode = '42501';
  end if;
  delete from public.buzon where id = p_mensaje;
end
$$;
revoke all on function public.buzon_borrar(uuid) from public, anon;
grant execute on function public.buzon_borrar(uuid) to authenticated;

-- Se guardan dos años.
select cron.schedule('jauria-borrar-buzon', '45 3 * * *',
  $c$delete from public.buzon where creado_en < now() - interval '2 years'$c$);

-- ============================================================================================== Avisos en la app
-- Una falta nueva (al afectado), un mensaje nuevo en el buzón (a quien lo lee) y una respuesta (a quien escribió).
-- Solo en la app y en la pantalla del móvil, nunca por correo. Se dan por vistos al abrir «Normas» o «Buzón».
alter table public.chat_vistos drop constraint chat_vistos_canal_check;
alter table public.chat_vistos add constraint chat_vistos_canal_check
  check (canal in ('general', 'junta', 'salida', 'noticia', 'gente', 'socio', 'sede', 'normas', 'buzon'));

create or replace function public.marcar_visto(p_canal text, p_ref uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.chat_vistos (usuario_id, canal, ref, visto_en)
  select (select auth.uid()), p_canal, p_ref, now()
  where (select auth.uid()) is not null and p_ref is not null
    and case p_canal
      when 'general' then private.puede('privado.ver', p_ref)
      when 'junta' then private.puede('socios.gestionar', p_ref)
      when 'gente' then private.puede('socios.gestionar', p_ref)
      when 'socio' then p_ref = any (private.mis_clubes())
      when 'sede' then private.puede('privado.ver', p_ref)
      when 'normas' then p_ref = any (private.mis_clubes())
      when 'buzon' then p_ref = any (private.mis_clubes())
      when 'salida' then exists (select 1 from public.salidas s where s.id = p_ref and private.puede('privado.ver', s.club_id))
      when 'noticia' then exists (select 1 from public.noticias n
                                  where n.id = p_ref and (n.club_id = any (private.mis_clubes()) or private.puede('privado.ver', n.club_id)))
      else false
    end
  on conflict (usuario_id, canal, ref) do update set visto_en = excluded.visto_en
$$;

-- Los avisos del buzón (sin decir nunca de quién es un mensaje). Aparte porque mira `autor_id`, que no se deja leer.
create function private.avisos_del_buzon(p_club uuid)
returns table (tipo text, ref uuid, titulo text, cuantos int, ultimo timestamptz)
language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id),
  visto as (
    select greatest(
             coalesce((select v.visto_en from public.chat_vistos v, yo where v.usuario_id = yo.id and v.canal = 'buzon' and v.ref = p_club), '-infinity'),
             coalesce((select m.alta_en from public.miembros m, yo where m.club_id = p_club and m.usuario_id = yo.id and m.activo), '-infinity'),
             now() - interval '30 days') as desde
  )
  select 'buzon'::text, p_club, 'Mensaje en el buzón'::text, count(*)::int, max(b.creado_en)
  from public.buzon b join public.clubes c on c.id = b.club_id, yo, visto
  where b.club_id = p_club and c.buzon_activo and b.respuesta is null and b.autor_id is distinct from yo.id
    and private.lee_el_buzon(p_club, b.para) and b.creado_en > visto.desde
  having count(*) > 0
  union all
  select 'buzon_respuesta'::text, p_club, 'Te han contestado en el buzón'::text, count(*)::int, max(b.respondida_en)
  from public.buzon b join public.clubes c on c.id = b.club_id, yo, visto
  where b.club_id = p_club and c.buzon_activo and b.autor_id = yo.id and b.respondida_en > visto.desde
  having count(*) > 0
$$;
revoke all on function private.avisos_del_buzon(uuid) from public, anon;
grant execute on function private.avisos_del_buzon(uuid) to authenticated;

create or replace function public.mis_avisos(p_club uuid)
returns table (tipo text, ref uuid, titulo text, cuantos int, ultimo timestamptz)
language sql stable set search_path = '' as $$
  with yo as (
    select (select auth.uid()) as id
  ),
  pref as (
    select coalesce(p.chat_general, true) as chat_general, coalesce(p.chat_junta, true) as chat_junta,
           coalesce(p.chat_salidas, true) as chat_salidas, coalesce(p.noticias, true) as noticias,
           coalesce(p.comentarios, true) as comentarios, coalesce(p.sede, true) as sede
    from yo left join public.preferencias_avisos p on p.usuario_id = yo.id
  ),
  base as (
    select greatest(coalesce((select m.alta_en from public.miembros m, yo
                              where m.club_id = p_club and m.usuario_id = yo.id and m.activo), '-infinity'),
                    now() - interval '30 days') as desde
  ),
  vistos as (
    select v.canal, v.ref, v.visto_en from public.chat_vistos v, yo where v.usuario_id = yo.id
  ),
  club as (
    select m.canal as tipo, p_club as ref, case m.canal when 'junta' then 'Chat de la junta' else 'Chat del club' end as titulo,
           count(*)::int as cuantos, max(m.creado_en) as ultimo
    from public.chat_mensajes m, yo, base, pref
    where m.club_id = p_club and m.canal in ('general', 'junta') and m.autor_id <> yo.id
      and ((m.canal = 'general' and pref.chat_general) or (m.canal = 'junta' and pref.chat_junta))
      and m.creado_en > now() - interval '30 days'
      and m.creado_en > greatest(base.desde, coalesce((select v.visto_en from vistos v where v.canal = m.canal and v.ref = p_club), '-infinity'))
    group by m.canal
  ),
  salidas as (
    select 'salida'::text, s.id, s.titulo, count(*)::int, max(m.creado_en)
    from public.chat_mensajes m
    join public.salidas s on s.id = m.salida_id, yo, base, pref
    where m.club_id = p_club and m.canal = 'salida' and m.autor_id <> yo.id and pref.chat_salidas
      and (s.creado_por = yo.id
           or exists (select 1 from public.asistencias a where a.salida_id = s.id and a.usuario_id = yo.id)
           or exists (select 1 from public.chat_mensajes mio where mio.salida_id = s.id and mio.autor_id = yo.id))
      and m.creado_en > now() - interval '30 days'
      and m.creado_en > greatest(base.desde, coalesce((select v.visto_en from vistos v where v.canal = 'salida' and v.ref = s.id), '-infinity'))
    group by s.id, s.titulo
  ),
  noticias as (
    select 'noticia'::text, n.id, n.titulo, 1, n.publicada_en
    from public.noticias n, yo, pref
    where n.club_id = p_club and pref.noticias and n.autor_id is distinct from yo.id
      and n.publicada_en > now() - interval '30 days'
      and not exists (select 1 from public.noticias_leidas l where l.noticia_id = n.id and l.usuario_id = yo.id)
      and not exists (select 1 from vistos v where v.canal = 'noticia' and v.ref = n.id)
  ),
  comentarios as (
    select 'comentarios'::text, n.id, n.titulo, count(*)::int, max(m.creado_en)
    from public.chat_mensajes m
    join public.noticias n on n.id = m.noticia_id, yo, base, pref
    where m.club_id = p_club and m.canal = 'noticia' and m.autor_id <> yo.id and pref.comentarios
      and (n.autor_id = yo.id
           or exists (select 1 from vistos v where v.canal = 'noticia' and v.ref = n.id)
           or exists (select 1 from public.chat_mensajes mio where mio.noticia_id = n.id and mio.autor_id = yo.id))
      and m.creado_en > now() - interval '30 days'
      and m.creado_en > greatest(base.desde, coalesce((select v.visto_en from vistos v where v.canal = 'noticia' and v.ref = n.id), '-infinity'))
    group by n.id, n.titulo
  ),
  nuevas as (
    select 'salida_nueva'::text, s.id, s.titulo, 1, s.creado_en
    from public.salidas s, yo, base
    where s.club_id = p_club and s.estado = 'programada' and s.fecha > now()
      and s.creado_en > base.desde and s.creado_por is distinct from yo.id
      and not exists (select 1 from vistos v where v.canal = 'salida' and v.ref = s.id)
      and not exists (select 1 from public.asistencias a where a.salida_id = s.id and a.usuario_id = yo.id)
      -- A quien no puede apuntarse desde la app (el simpatizante) no se le invita a apuntarse.
      and private.puede('salidas.apuntarse', p_club)
  ),
  canceladas as (
    select 'cancelada'::text, s.id, s.titulo, 1, s.cancelada_en
    from public.salidas s join public.asistencias a on a.salida_id = s.id, yo
    where s.club_id = p_club and a.usuario_id = yo.id and s.estado = 'cancelada'
      and s.cancelada_en > now() - interval '30 days'
      and s.cancelada_en > coalesce((select v.visto_en from vistos v where v.canal = 'salida' and v.ref = s.id), '-infinity')
  ),
  -- Para quien lleva la gente: lo nuevo desde la última vez que abrió el panel.
  gente_vista as (
    select greatest(base.desde, coalesce((select v.visto_en from vistos v where v.canal = 'gente' and v.ref = p_club), '-infinity')) as desde
    from base
  ),
  solicitudes as (
    select 'solicitud'::text, p_club, 'Quieren unirse'::text, count(*)::int, max(s.creado_en)
    from public.solicitudes s, gente_vista g
    where s.club_id = p_club and s.estado = 'pendiente' and private.puede('socios.gestionar', p_club)
      and s.creado_en > g.desde
    having count(*) > 0
  ),
  altas as (
    select 'altas'::text, p_club, 'Gente nueva'::text, count(*)::int, max(m.alta_en)
    from public.miembros m, gente_vista g, yo
    where m.club_id = p_club and m.activo and m.usuario_id <> yo.id and private.puede('socios.gestionar', p_club)
      and m.alta_en > g.desde
    having count(*) > 0
  ),
  -- Me han hecho socio (era simpatizante o aspirante) en los últimos 30 días y aún no he abierto el inicio.
  socio as (
    select 'socio'::text, p_club, 'Ya eres de pleno derecho'::text, 1, m.pasa_a_socio_en
    from public.miembros m, yo
    where m.club_id = p_club and m.usuario_id = yo.id and m.activo
      and m.rol not in ('simpatizante', 'aspirante')
      and m.pasa_a_socio_en > now() - interval '30 days'
      and m.pasa_a_socio_en > coalesce((select v.visto_en from vistos v where v.canal = 'socio' and v.ref = p_club), '-infinity')
  ),
  -- La salida que llevo y hay que abrir, en menos de 36 horas y aún sin el punto en el mapa: sin él no se puede
  -- abrir y se cancela sola. Se va en cuanto se pone el punto (no hace falta marcarlo como visto).
  sin_punto as (
    select 'sin_punto'::text, s.id, s.titulo, 1, s.fecha - interval '36 hours'
    from public.salidas s, yo
    where s.club_id = p_club and s.creado_por = yo.id and s.estado = 'programada' and s.abrir_obligatorio
      and s.encuentro_lat is null and s.fecha > now() and s.fecha < now() + interval '36 hours'
  ),
  -- Salidas en las que espero y en las que ha quedado sitio después de la última vez que abrí la salida.
  huecos as (
    select 'hueco'::text, s.id, s.titulo, 1, e.hueco_en
    from public.salida_espera e join public.salidas s on s.id = e.salida_id, yo
    where e.usuario_id = yo.id and s.club_id = p_club and s.estado = 'programada' and s.fecha > now()
      and e.hueco_en is not null
      and not private.salida_completa(s.id)
      and e.hueco_en > coalesce((select v.visto_en from vistos v where v.canal = 'salida' and v.ref = s.id), '-infinity')
  ),
  -- La sede se ha abierto (la abrió otro) y aún no he mirado la sede desde entonces. Se va al cerrarse.
  sede as (
    select 'sede'::text, p_club, 'Sede abierta'::text, 1, a.abierta_en
    from public.sede_aperturas a join public.clubes c on c.id = a.club_id, yo, pref
    where a.club_id = p_club and a.cerrada_en is null and a.hasta > now() and c.sede_activa and pref.sede
      and a.abierta_por is distinct from yo.id and private.puede('privado.ver', p_club)
      and a.abierta_en > coalesce((select v.visto_en from vistos v where v.canal = 'sede' and v.ref = p_club), '-infinity')
  ),
  -- Me han apuntado una falta (quita puntos del carné) y aún no he mirado «Normas».
  faltas as (
    select 'falta'::text, p_club, 'Te han apuntado una falta'::text, count(*)::int, max(f.puesta_en)
    from public.faltas f join public.clubes c on c.id = f.club_id, yo
    where f.club_id = p_club and f.usuario_id = yo.id and c.normas_activas and f.puesta_en > now() - interval '30 days'
      and f.puesta_en > coalesce((select v.visto_en from vistos v where v.canal = 'normas' and v.ref = p_club), '-infinity')
    having count(*) > 0
  ),
  -- Hay normas que no he leído (nunca o desde que la junta las cambió).
  normas_nuevas as (
    select 'normas'::text, p_club, 'Normas del club'::text, 1, c.normas_cambiadas_en
    from public.clubes c, yo
    where c.id = p_club and c.normas_activas and c.normas_cambiadas_en is not null and private.puede('privado.ver', p_club)
      and exists (select 1 from public.normas n where n.club_id = p_club)
      and c.normas_cambiadas_en > coalesce((select a.aceptadas_en from public.normas_aceptadas a
                                            where a.club_id = p_club and a.usuario_id = yo.id), '-infinity')
  ),
  -- Para la junta: alguien ha dado su versión de una falta.
  versiones as (
    select 'version'::text, p_club, 'Versión de una falta'::text, count(*)::int, max(f.version_en)
    from public.faltas f join public.clubes c on c.id = f.club_id, yo
    where f.club_id = p_club and c.normas_activas and private.puede('socios.gestionar', p_club)
      and f.usuario_id <> yo.id and f.version_en > now() - interval '30 days'
      and f.version_en > coalesce((select v.visto_en from vistos v where v.canal = 'normas' and v.ref = p_club), '-infinity')
    having count(*) > 0
  ),
  -- El buzón (mensajes nuevos para quien lo lee; respuestas para quien escribió): aparte, porque mira el autor.
  buzon as (
    select * from private.avisos_del_buzon(p_club)
  )
  select * from (
    select * from club
    union all select * from nuevas
    union all select * from canceladas
    union all select * from salidas
    union all select * from noticias
    union all select * from comentarios
    union all select * from solicitudes
    union all select * from altas
    union all select * from huecos
    union all select * from socio
    union all select * from sin_punto
    union all select * from sede
    union all select * from faltas
    union all select * from normas_nuevas
    union all select * from versiones
    union all select * from buzon
  ) todo
  where (select id from yo) is not null
    and (p_club = any (private.mis_clubes()) or private.puede('privado.ver', p_club))
  order by ultimo desc
$$;

-- A la pantalla del móvil (a quien lo tenga encendido): la falta al afectado; el mensaje nuevo a quien lee el buzón;
-- la respuesta a quien escribió.
create function private.empujar_normas_y_buzon()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_a uuid[];
begin
  if tg_table_name = 'faltas' and tg_op = 'INSERT' then
    perform private.empujar(new.club_id, array[new.usuario_id]);
  elsif tg_table_name = 'faltas' then
    if new.version_en is distinct from old.version_en then
      perform private.empujar(new.club_id, private.miembros_de(new.club_id, 'socios.gestionar'));
    end if;
  elsif tg_op = 'INSERT' then
    select coalesce(array_agg(u), '{}') into v_a from unnest(private.miembros_de(new.club_id, 'socios.gestionar')) u
    where new.para = 'junta'
       or exists (select 1 from public.miembros m where m.club_id = new.club_id and m.usuario_id = u and m.rol = 'presidente');
    if cardinality(v_a) > 0 then
      perform private.empujar(new.club_id, v_a);
    end if;
  elsif new.respondida_en is distinct from old.respondida_en and new.autor_id is not null then
    perform private.empujar(new.club_id, array[new.autor_id]);
  end if;
  return null;
end
$$;
revoke execute on function private.empujar_normas_y_buzon() from public, anon, authenticated;
create trigger zz_empujar after insert or update of version_en on public.faltas for each row execute function private.empujar_normas_y_buzon();
create trigger zz_empujar after insert or update on public.buzon for each row execute function private.empujar_normas_y_buzon();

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
$$;
revoke execute on function public.mis_datos() from public, anon;
grant execute on function public.mis_datos() to authenticated;
