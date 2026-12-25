-- El tope de 12 fotos por persona y salida (JAU071) se contaba sin candado: varias subidas a la vez contaban las mismas y
-- entraban de más. Igual que en la 169: un candado por salida y persona antes de contar. Lo demás, como en la 38.
create or replace function private.salida_fotos_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
begin
  select * into v_salida from public.salidas s where s.id = new.salida_id;
  if v_salida.id is null then
    return new;
  end if;
  new.club_id := v_salida.club_id;
  if v_salida.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if v_salida.fecha > now() then
    raise exception 'Las fotos se suben cuando la salida ya ha empezado.' using hint = 'JAU070';
  end if;
  if not private.es_foto_de_galeria(new.ruta, new.club_id, new.autor_id) then
    raise exception 'La foto tiene que ser tuya y de este club.' using hint = 'JAU072';
  end if;
  -- Con sesión: dentro de las dos semanas, subida de verdad y de alguien que fue (o de quien organiza salidas). Quien no
  -- ve lo privado del club ya lo rechaza la regla de la tabla.
  if (select auth.uid()) is not null and private.puede('privado.ver', new.club_id) then
    new.creada_en := now();
    if v_salida.fecha < now() - interval '14 days' then
      raise exception 'Las fotos de una salida se suben en las dos semanas siguientes.' using hint = 'JAU078';
    end if;
    if not exists (select 1 from public.imagenes i where i.ruta = new.ruta) then
      raise exception 'No se encuentra la foto: súbela otra vez.' using hint = 'JAU072';
    end if;
    if not exists (select 1 from public.asistencias a where a.salida_id = new.salida_id and a.usuario_id = new.autor_id and a.fue is not false)
       and not private.puede('salidas.organizar', new.club_id) then
      raise exception 'Las fotos de la galería las suben quienes fueron a la salida.' using hint = 'JAU072';
    end if;
  end if;
  perform pg_advisory_xact_lock(hashtext('salida_fotos:' || new.salida_id::text || ':' || new.autor_id::text));
  if (select count(*) from public.salida_fotos f where f.salida_id = new.salida_id and f.autor_id = new.autor_id) >= 12 then
    raise exception 'Ya has subido 12 fotos de esta salida. Borra alguna para subir otra.' using hint = 'JAU071';
  end if;
  return new;
end
$$;

-- Lo mismo con las fotos guardadas (`imagenes`): los topes por persona y por club los cuenta la regla «subir». Un candado por
-- carpeta (la del club o la de la persona) antes de contar, y las cuentas pasan a VOLATILE: una función STABLE mira la foto de
-- la base de cuando empezó la orden, o sea, de antes de esperar al candado.
create function private.imagenes_candado()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('imagenes:' || case when new.ruta like 'u/%' then split_part(new.ruta, '/', 2)
                                                             else split_part(new.ruta, '/', 1) end));
  return new;
end
$$;
revoke all on function private.imagenes_candado() from public;
create trigger a0_candado before insert on public.imagenes
  for each row execute function private.imagenes_candado();

alter function private.imagenes_de_club(uuid) volatile;
alter function private.club_tiene_hueco(text) volatile;
alter function private.galeria_tiene_hueco(text) volatile;
alter function private.me_caben_fotos_de_galeria(text) volatile;
alter function private.me_cabe_otra_foto() volatile;

-- La galería tiene los mismos topes para todos: quien publica noticias o administra el club entraba por la primera parte de
-- la regla, que no los mira. Lo demás de la regla, como en la 78.
drop policy "subir" on public.imagenes;
create policy "subir" on public.imagenes for insert to authenticated
  with check (
    (split_part(ruta, '/', 2) not like 'g.%' and private.puede_con_imagenes(ruta) and private.club_tiene_hueco(ruta))
    or (private.es_mi_fichero(ruta) and private.me_cabe_otra_foto())
    or (private.es_mi_foto_de_galeria(ruta) and private.galeria_tiene_hueco(ruta) and private.me_caben_fotos_de_galeria(ruta))
  );
