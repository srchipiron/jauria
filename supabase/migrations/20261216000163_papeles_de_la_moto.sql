-- Jauría · los papeles de la moto en «Mi taller» (16/12/2026, el dueño dijo que sí).
-- Cada uno guarda en su moto la póliza del seguro, el permiso de circulación, la ficha técnica o la ITV, en PDF o foto,
-- para tenerlos a mano en el móvil (en un control o en un percance). Privado del todo, como el resto de «Mi taller»:
-- solo lo ve y lo toca su dueño; ni la junta ni la administración de Jauría.
-- El fichero va al mismo almacén que las fotos, en la carpeta de la persona (`u/<su id>/p.<al azar>.<extensión>`), y su
-- ruta no se lee desde fuera: el servidor la pide con la clave de servicio después de comprobar con la sesión de quien
-- lo pide que el papel es suyo (como los documentos del club, migración 71). Errores: JAU038 (como el resto del taller).

create table public.taller_papeles (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  moto_id uuid not null references public.motos (id) on delete cascade,
  clase text not null check (clase in ('seguro', 'permiso', 'ficha', 'itv', 'otro')),
  titulo text check (titulo is null or char_length(titulo) between 1 and 80),
  ruta text not null unique,
  nombre_fichero text not null check (char_length(nombre_fichero) between 1 and 160),
  tipo text not null check (tipo in ('application/pdf', 'image/jpeg', 'image/png')),
  bytes int not null check (bytes between 1 and 5000000),
  subido_en timestamptz not null default now()
);
comment on table public.taller_papeles is 'Mi taller: papeles de cada moto (póliza, permiso…). Solo de su dueño; la ruta solo la lee el servidor.';
create index taller_papeles_moto_idx on public.taller_papeles (moto_id, subido_en desc);
create index taller_papeles_usuario_idx on public.taller_papeles (usuario_id);

-- La moto tiene que ser de quien sube, el fichero en su carpeta, y como mucho 10 papeles por moto. No se cambian: se
-- quita y se sube otro (solo el título).
create function private.taller_papeles_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_dueno uuid;
begin
  if tg_op = 'UPDATE' then
    new.usuario_id := old.usuario_id;
    new.moto_id := old.moto_id;
    new.clase := old.clase;
    new.ruta := old.ruta;
    new.nombre_fichero := old.nombre_fichero;
    new.tipo := old.tipo;
    new.bytes := old.bytes;
    new.subido_en := old.subido_en;
    return new;
  end if;
  select m.usuario_id into v_dueno from public.motos m where m.id = new.moto_id;
  if v_dueno is null or ((select auth.uid()) is not null and v_dueno <> (select auth.uid())) then
    raise exception 'Esa moto no es tuya.' using hint = 'JAU038';
  end if;
  new.usuario_id := v_dueno;
  new.subido_en := now();
  if new.ruta not like 'u/' || v_dueno::text || '/p.%' then
    raise exception 'El fichero tiene que estar en tu carpeta.' using hint = 'JAU038';
  end if;
  if (select count(*) from public.taller_papeles p where p.moto_id = new.moto_id) >= 10 then
    raise exception 'Como mucho 10 papeles por moto. Quita alguno antiguo para subir otro.' using hint = 'JAU038';
  end if;
  return new;
end
$$;
-- Para que dos subidas a la vez no se salten el tope (migración 107); usuario_id ya viene de auth.uid().
create trigger a0_candado before insert on public.taller_papeles
  for each row execute function private.candado_por_persona('usuario_id');
create trigger a_reglas before insert or update on public.taller_papeles
  for each row execute function private.taller_papeles_reglas();

alter table public.taller_papeles enable row level security;
create policy "solo mío" on public.taller_papeles for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

revoke all on public.taller_papeles from anon, authenticated;
-- Sin la ruta: dónde está el fichero solo lo sabe el servidor.
grant select (id, usuario_id, moto_id, clase, titulo, nombre_fichero, tipo, bytes, subido_en) on public.taller_papeles to authenticated;
grant insert (moto_id, clase, titulo, ruta, nombre_fichero, tipo, bytes) on public.taller_papeles to authenticated;
grant update (titulo) on public.taller_papeles to authenticated;
grant delete on public.taller_papeles to authenticated;
grant all on public.taller_papeles to service_role;

-- Quitar un papel: solo su dueño. Devuelve la ruta para que el servidor borre el fichero (o null si no es suyo).
create function public.quitar_papel(p_papel uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_ruta text;
begin
  if (select auth.uid()) is null then
    return null;
  end if;
  delete from public.taller_papeles p where p.id = p_papel and p.usuario_id = (select auth.uid()) returning p.ruta into v_ruta;
  return v_ruta;
end
$$;
revoke execute on function public.quitar_papel(uuid) from public, anon;
grant execute on function public.quitar_papel(uuid) to authenticated;
