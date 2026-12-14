-- Jauría · la nevera de la sede (10/12/2026; pedido de Javi a partir de lo que le enseñó otro club).
--
-- La nevera de confianza del local: agua, refrescos, cervezas, frutos secos… Cada uno coge lo que quiere y lo apunta
-- en la app de un toque («Me he tomado una»); se descuenta de lo que queda y se suma a lo que debe. La junta ve lo
-- que debe cada uno y lo da por pagado cuando le hacen el Bizum. Cuando quedan pocos, la junta lo ve marcado en
-- su lista para reponer.
--
-- Se enciende en «Lo que usa el club» (`clubes.nevera_activa`), solo en clubes.
--
-- - `nevera_productos`: los pone la junta (`socios.gestionar`), con foto, precio (en céntimos), cuántos quedan (o sin
--   contar). Los ven los del club (`privado.ver`).
-- - `nevera_consumos`: solo por `nevera_tomar` (y `nevera_deshacer`, los 10 minutos siguientes, por si se tocó sin
--   querer). Guardan el nombre y el precio de ese momento. Cada uno ve los suyos; la junta, todos.
-- - `nevera_saldar`: la junta da por pagado lo que debe alguien.
--
-- Errores nuevos (HINT):
--   JAU146  El producto no está bien (nombre, precio de 0 a 1.000 €, cantidades)
--   JAU147  No quedan unidades de ese producto
--   JAU148  Ese consumo ya no se puede deshacer (pasados 10 minutos, pagado o de otro)

alter table public.clubes add column nevera_activa boolean not null default false;
comment on column public.clubes.nevera_activa is 'El club usa «Nevera»: productos de la sede que cada uno apunta al cogerlos.';
grant select (nevera_activa) on public.clubes to anon;

create table public.nevera_productos (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 60),
  precio_centimos int not null check (precio_centimos between 0 and 100000),
  quedan int check (quedan between 0 and 100000),
  foto text unique,
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);
comment on table public.nevera_productos is 'Lo que hay en la nevera de la sede: nombre, foto, precio, y cuántos quedan. Lo lleva la junta.';
create index nevera_productos_club_idx on public.nevera_productos (club_id, activo, nombre);

create table public.nevera_consumos (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  producto_id uuid references public.nevera_productos (id) on delete set null,
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  nombre text not null,
  precio_centimos int not null,
  cantidad int not null check (cantidad between 1 and 20),
  creado_en timestamptz not null default now(),
  pagado_en timestamptz,
  pagado_por uuid references public.perfiles (id) on delete set null
);
comment on table public.nevera_consumos is 'Lo que cada uno coge de la nevera (solo por nevera_tomar) y si ya está pagado.';
create index nevera_consumos_club_idx on public.nevera_consumos (club_id, pagado_en, creado_en desc);
create index nevera_consumos_usuario_idx on public.nevera_consumos (usuario_id, creado_en desc);
create index nevera_consumos_producto_idx on public.nevera_consumos (producto_id);
create index nevera_consumos_pagado_por_idx on public.nevera_consumos (pagado_por);

-- ---------------------------------------------------------------------------------------------- Reglas
create function private.nevera_productos_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.club_id <> old.club_id then
    raise exception 'Un producto no pasa a otro club.' using hint = 'JAU010';
  end if;
  new.nombre := btrim(coalesce(new.nombre, ''));
  if new.nombre = '' or char_length(new.nombre) > 60 or new.precio_centimos is null
     or new.precio_centimos not between 0 and 100000 or coalesce(new.quedan, 0) not between 0 and 100000
     then
    raise exception 'El producto no está bien: ponle nombre (60 letras como mucho) y un precio de 0 a 1.000 €.' using hint = 'JAU146';
  end if;
  if new.foto is not null and new.foto is distinct from (case when tg_op = 'UPDATE' then old.foto end)
     and not private.es_foto_de_galeria(new.foto, new.club_id, (select auth.uid())) then
    raise exception 'La foto del producto tiene que ser de este club.' using hint = 'JAU146';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.nevera_productos p where p.club_id = new.club_id) >= 200 then
    raise exception 'Ya hay 200 productos: quita los que ya no tengáis.' using hint = 'JAU146';
  end if;
  return new;
end
$$;
revoke all on function private.nevera_productos_reglas() from public;
create trigger a_reglas before insert or update on public.nevera_productos
  for each row execute function private.nevera_productos_reglas();

-- ---------------------------------------------------------------------------------------------- Quién ve y toca qué
alter table public.nevera_productos enable row level security;
alter table public.nevera_consumos enable row level security;
grant select, delete on public.nevera_productos to authenticated;
grant insert (club_id, nombre, precio_centimos, quedan, foto, activo) on public.nevera_productos to authenticated;
grant update (nombre, precio_centimos, quedan, foto, activo) on public.nevera_productos to authenticated;
grant select on public.nevera_consumos to authenticated;

create policy "los ven los del club" on public.nevera_productos for select to authenticated
  using (club_id = any ((select private.clubes_con('privado.ver'))::uuid[]) or (select private.es_admin()));
create policy "los pone la junta" on public.nevera_productos for insert to authenticated
  with check (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));
create policy "los cambia la junta" on public.nevera_productos for update to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]))
  with check (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]));
create policy "los quita la junta" on public.nevera_productos for delete to authenticated
  using (club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[]) or (select private.es_admin()));
create policy "los míos o la junta" on public.nevera_consumos for select to authenticated
  using (usuario_id = (select auth.uid()) or club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
         or (select private.es_admin()));

create trigger zz_registro_admin after insert or update or delete on public.nevera_productos
  for each row execute function private.anotar_admin_en_club('producto de la nevera', 'socios.gestionar');

-- ---------------------------------------------------------------------------------------------- Coger, deshacer, saldar
-- «Me he tomado una»: apunta lo que coge quien tiene la sesión y lo descuenta. Devuelve lo que debe ahora (céntimos).
create function public.nevera_tomar(p_producto uuid, p_cantidad int default 1)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_p public.nevera_productos;
begin
  select * into v_p from public.nevera_productos p where p.id = p_producto for update;
  if v_yo is null or v_p.id is null or not v_p.activo or not private.puede('privado.ver', v_p.club_id)
     or not exists (select 1 from public.clubes c where c.id = v_p.club_id and c.nevera_activa) then
    raise exception 'Ese producto ya no está en la nevera.' using hint = 'JAU147';
  end if;
  if p_cantidad is null or p_cantidad not between 1 and 20 then
    raise exception 'Apunta de 1 a 20 de una vez.' using hint = 'JAU146';
  end if;
  if v_p.quedan is not null and v_p.quedan < p_cantidad then
    raise exception 'No quedan (según la app). Si has cogido uno, avisa a la junta para que lo cuadre.' using hint = 'JAU147';
  end if;
  update public.nevera_productos set quedan = quedan - p_cantidad where id = v_p.id and quedan is not null;
  insert into public.nevera_consumos (club_id, producto_id, usuario_id, nombre, precio_centimos, cantidad)
  values (v_p.club_id, v_p.id, v_yo, v_p.nombre, v_p.precio_centimos, p_cantidad);
  return (select coalesce(sum(c.precio_centimos * c.cantidad), 0)::int from public.nevera_consumos c
          where c.club_id = v_p.club_id and c.usuario_id = v_yo and c.pagado_en is null);
end
$$;
revoke all on function public.nevera_tomar(uuid, int) from public, anon;
grant execute on function public.nevera_tomar(uuid, int) to authenticated;

-- Por si se tocó sin querer: lo suyo, sin pagar y de hace menos de 10 minutos. Devuelve las unidades al producto.
create function public.nevera_deshacer(p_consumo uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_c public.nevera_consumos;
begin
  select * into v_c from public.nevera_consumos c where c.id = p_consumo for update;
  if v_c.id is null or v_c.usuario_id is distinct from (select auth.uid()) or v_c.pagado_en is not null
     or v_c.creado_en < now() - interval '10 minutes' then
    raise exception 'Eso ya no se puede deshacer: pídeselo a la junta.' using hint = 'JAU148';
  end if;
  update public.nevera_productos set quedan = quedan + v_c.cantidad where id = v_c.producto_id and quedan is not null;
  delete from public.nevera_consumos where id = v_c.id;
end
$$;
revoke all on function public.nevera_deshacer(uuid) from public, anon;
grant execute on function public.nevera_deshacer(uuid) to authenticated;

-- La junta da por pagado lo que debe alguien (todo lo pendiente). Devuelve cuánto era (céntimos).
create function public.nevera_saldar(p_club uuid, p_usuario uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_total int;
begin
  if not private.puede('socios.gestionar', p_club) then
    raise exception 'Solo la junta da por pagada la nevera.' using errcode = '42501';
  end if;
  with pagados as (
    update public.nevera_consumos set pagado_en = now(), pagado_por = (select auth.uid())
    where club_id = p_club and usuario_id = p_usuario and pagado_en is null
    returning precio_centimos * cantidad as importe
  )
  select coalesce(sum(importe), 0)::int into v_total from pagados;
  return v_total;
end
$$;
revoke all on function public.nevera_saldar(uuid, uuid) from public, anon;
grant execute on function public.nevera_saldar(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------- Limpieza
-- Lo pagado se guarda dos años (para las cuentas del club); lo que se debe no se borra nunca solo.
select cron.schedule('jauria-borrar-nevera', '55 3 * * *',
  $c$delete from public.nevera_consumos where pagado_en < now() - interval '2 years'$c$);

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
$$;
revoke execute on function public.mis_datos() from public, anon;
grant execute on function public.mis_datos() to authenticated;
