-- Jauría · el material del club (10/12/2026; Javi: «lo de la banderola y esas cosas, el stock de objetos de la sede»).
--
-- Lo que el club tiene y se presta: la banderola, la carpa, los chalecos, las pegatinas, la caja de herramientas…
-- Cada cosa con foto, cuántas hay y dónde se guardan. Quien se lleva algo toca «Me lo llevo» y todos ven quién lo
-- tiene y desde cuándo; al traerlo, «Lo devuelvo». La junta pone y quita el material y puede apuntar o devolver por
-- otro (quien no lleva el móvil).
--
-- Se enciende en «Lo que usa el club» (`clubes.material_activo`), solo en clubes.
--
-- - `material`: lo pone la junta (`socios.gestionar`); lo ven los del club (`privado.ver`).
-- - `material_prestamos`: solo por `material_llevar` y `material_devolver`. Los ven los del club: saber quién tiene
--   la banderola es justo lo que hace falta. Lo devuelto se borra a los dos años.
--
-- Errores nuevos (HINT):
--   JAU154  No quedan tantos en la sede (están prestados)
--   JAU155  El material no está bien (nombre, cantidad, dónde, foto)

alter table public.clubes add column material_activo boolean not null default false;
comment on column public.clubes.material_activo is 'El club usa «Material»: lo que tiene el club, dónde está y quién se lo ha llevado.';
grant select (material_activo) on public.clubes to anon;

create table public.material (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 60),
  cantidad int not null default 1 check (cantidad between 0 and 10000),
  donde text check (char_length(donde) <= 80),
  foto text unique,
  creado_en timestamptz not null default now()
);
comment on table public.material is 'Lo que tiene el club y se presta (banderola, carpa, chalecos…): cuántos y dónde se guardan. Lo lleva la junta.';
create index material_club_idx on public.material (club_id, nombre);

create table public.material_prestamos (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  material_id uuid not null references public.material (id) on delete cascade,
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  cuantos int not null default 1 check (cuantos between 1 and 10000),
  desde timestamptz not null default now(),
  devuelto_en timestamptz
);
comment on table public.material_prestamos is 'Quién se ha llevado material del club y cuándo lo devolvió (solo por material_llevar y material_devolver).';
create index material_prestamos_material_idx on public.material_prestamos (material_id, devuelto_en);
create index material_prestamos_club_idx on public.material_prestamos (club_id, devuelto_en);
create index material_prestamos_usuario_idx on public.material_prestamos (usuario_id);

-- ---------------------------------------------------------------------------------------------- Reglas
create function private.material_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.club_id <> old.club_id then
    raise exception 'El material no pasa a otro club.' using hint = 'JAU010';
  end if;
  new.nombre := btrim(coalesce(new.nombre, ''));
  new.donde := nullif(btrim(coalesce(new.donde, '')), '');
  if new.nombre = '' or char_length(new.nombre) > 60 or new.cantidad is null or new.cantidad not between 0 and 10000
     or char_length(coalesce(new.donde, '')) > 80 then
    raise exception 'El material no está bien: ponle nombre (60 letras como mucho), cuántos hay y, si quieres, dónde se guarda.' using hint = 'JAU155';
  end if;
  if new.foto is not null and new.foto is distinct from (case when tg_op = 'UPDATE' then old.foto end)
     and not private.es_foto_de_galeria(new.foto, new.club_id, (select auth.uid())) then
    raise exception 'La foto del material tiene que ser de este club.' using hint = 'JAU155';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.material m where m.club_id = new.club_id) >= 300 then
    raise exception 'Ya hay 300 cosas apuntadas: quita las que ya no tengáis.' using hint = 'JAU155';
  end if;
  return new;
end
$$;
revoke all on function private.material_reglas() from public;
create trigger a_reglas before insert or update on public.material
  for each row execute function private.material_reglas();

-- ---------------------------------------------------------------------------------------------- Quién ve y toca qué
alter table public.material enable row level security;
alter table public.material_prestamos enable row level security;
grant select, delete on public.material to authenticated;
grant insert (club_id, nombre, cantidad, donde, foto) on public.material to authenticated;
grant update (nombre, cantidad, donde, foto) on public.material to authenticated;
grant select on public.material_prestamos to authenticated;

create policy "lo ven los del club" on public.material for select to authenticated
  using (club_id = any ((select private.clubes_con('privado.ver'))::uuid[]) or (select private.es_admin()));
create policy "lo pone la junta" on public.material for insert to authenticated
  with check (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));
create policy "lo cambia la junta" on public.material for update to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]))
  with check (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));
create policy "lo quita la junta" on public.material for delete to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]) or (select private.es_admin()));
create policy "los ven los del club" on public.material_prestamos for select to authenticated
  using (club_id = any ((select private.clubes_con('privado.ver'))::uuid[]) or (select private.es_admin()));

create trigger zz_registro_admin after insert or update or delete on public.material
  for each row execute function private.anotar_admin_en_club('material del club', 'socios.gestionar');

-- ---------------------------------------------------------------------------------------------- Llevar y devolver
-- «Me lo llevo» (o la junta, por otro: `p_usuario`). Lo que queda en la sede = cuántos hay − lo prestado sin devolver.
create function public.material_llevar(p_material uuid, p_cuantos int default 1, p_usuario uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_m public.material;
  v_quedan int;
begin
  select * into v_m from public.material m where m.id = p_material for update;
  if v_yo is null or v_m.id is null or not private.puede('privado.ver', v_m.club_id)
     or not exists (select 1 from public.clubes c where c.id = v_m.club_id and c.material_activo) then
    raise exception 'Ese material ya no está apuntado.' using hint = 'JAU155';
  end if;
  if p_usuario is not null and p_usuario <> v_yo then
    if not private.puede('socios.gestionar', v_m.club_id) then
      raise exception 'Solo la junta apunta material a otra persona.' using errcode = '42501';
    end if;
    if not exists (select 1 from public.miembros mi where mi.club_id = v_m.club_id and mi.usuario_id = p_usuario and mi.activo) then
      raise exception 'Esa persona no es del club.' using hint = 'JAU155';
    end if;
  end if;
  if p_cuantos is null or p_cuantos < 1 then
    raise exception 'Di cuántos te llevas.' using hint = 'JAU155';
  end if;
  v_quedan := v_m.cantidad - coalesce((select sum(p.cuantos) from public.material_prestamos p
                                       where p.material_id = v_m.id and p.devuelto_en is null), 0);
  if p_cuantos > v_quedan then
    raise exception 'No quedan tantos en la sede: los demás están prestados.' using hint = 'JAU154';
  end if;
  insert into public.material_prestamos (club_id, material_id, usuario_id, cuantos)
  values (v_m.club_id, v_m.id, coalesce(p_usuario, v_yo), p_cuantos);
end
$$;
revoke all on function public.material_llevar(uuid, int, uuid) from public, anon;
grant execute on function public.material_llevar(uuid, int, uuid) to authenticated;

-- «Lo devuelvo»: quien lo tiene o la junta.
create function public.material_devolver(p_prestamo uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_p public.material_prestamos;
begin
  select * into v_p from public.material_prestamos p where p.id = p_prestamo for update;
  if v_p.id is null or v_p.devuelto_en is not null then
    return;
  end if;
  if v_p.usuario_id is distinct from (select auth.uid()) and not private.puede('socios.gestionar', v_p.club_id) then
    raise exception 'Lo devuelve quien lo tiene o la junta.' using errcode = '42501';
  end if;
  update public.material_prestamos set devuelto_en = now() where id = v_p.id;
end
$$;
revoke all on function public.material_devolver(uuid) from public, anon;
grant execute on function public.material_devolver(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------- Limpieza
select cron.schedule('jauria-borrar-material-devuelto', '57 3 * * *',
  $c$delete from public.material_prestamos where devuelto_en < now() - interval '2 years'$c$);

-- ---------------------------------------------------------------------------------------------- Llévate tus datos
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
  || jsonb_build_object('material', coalesce((
    select jsonb_agg(jsonb_build_object('club', c.nombre, 'material', m.nombre, 'cuantos', p.cuantos, 'desde', p.desde,
                                        'devuelto_en', p.devuelto_en) order by p.desde desc)
    from public.material_prestamos p join public.material m on m.id = p.material_id join public.clubes c on c.id = p.club_id
    where p.usuario_id = (select auth.uid())), '[]'::jsonb))
$$;
revoke execute on function public.mis_datos() from public, anon;
grant execute on function public.mis_datos() to authenticated;
