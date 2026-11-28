-- Jauría · varias motos por persona (28/11/2026, pedido por el dueño).
-- Cada persona tiene su garaje: hasta 6 motos, una de ellas la «principal», que es la que sale junto a su nombre en
-- todas partes. Para no tocar el resto de la app, la principal se copia sola a `perfiles.moto`, `moto_tipo` y
-- `moto_foto_ruta` (y al revés: lo que se cambie en el perfil va a la moto principal).
-- Es también la base de «Mi taller» (mantenimiento y papeles van por moto).
-- Errores nuevos (HINT): JAU037 (demasiadas motos).

create table public.motos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  nombre text check (nombre is null or char_length(nombre) between 1 and 120),
  tipo public.tipo_moto,
  foto_ruta text,
  principal boolean not null default false,
  creado_en timestamptz not null default now()
);
comment on table public.motos is 'Las motos de cada persona. La principal se copia a perfiles (moto, moto_tipo, moto_foto_ruta).';
create index motos_usuario_idx on public.motos (usuario_id);
create unique index motos_una_principal on public.motos (usuario_id) where principal;

-- ---------------------------------------------------------------------------------------------- Reglas
create function private.motos_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.usuario_id <> old.usuario_id then
    raise exception 'Una moto no cambia de dueño.' using hint = 'JAU010';
  end if;
  if new.foto_ruta is not null and not private.ruta_es_del_usuario(new.foto_ruta, new.usuario_id) then
    raise exception 'Las fotos del perfil tienen que ser tuyas.' using hint = 'JAU052';
  end if;
  if tg_op = 'INSERT' then
    new.creado_en := now();
    if (select count(*) from public.motos m where m.usuario_id = new.usuario_id) >= 6 then
      raise exception 'Como mucho 6 motos por persona. Quita alguna para añadir otra.' using hint = 'JAU037';
    end if;
    -- La primera es la principal.
    if not exists (select 1 from public.motos m where m.usuario_id = new.usuario_id and m.principal) then
      new.principal := true;
    end if;
  elsif old.principal and not new.principal and pg_trigger_depth() = 1 then
    -- La principal no se desmarca a mano: se elige otra y esta deja de serlo sola.
    new.principal := true;
  end if;
  if new.principal and (tg_op = 'INSERT' or not old.principal) then
    update public.motos set principal = false where usuario_id = new.usuario_id and principal and id <> new.id;
  end if;
  return new;
end
$$;
create trigger a_reglas before insert or update on public.motos for each row execute function private.motos_reglas();

-- La principal, al perfil.
create function private.motos_al_perfil()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_otra uuid;
begin
  if tg_op = 'DELETE' then
    if old.principal then
      select m.id into v_otra from public.motos m where m.usuario_id = old.usuario_id order by m.creado_en, m.id limit 1;
      if v_otra is not null then
        update public.motos set principal = true where id = v_otra;
      else
        update public.perfiles set moto = null, moto_tipo = null, moto_foto_ruta = null
         where id = old.usuario_id and (moto is not null or moto_tipo is not null or moto_foto_ruta is not null);
      end if;
    end if;
    return old;
  end if;
  if new.principal then
    update public.perfiles set moto = new.nombre, moto_tipo = new.tipo, moto_foto_ruta = new.foto_ruta
     where id = new.usuario_id
       and (moto is distinct from new.nombre or moto_tipo is distinct from new.tipo or moto_foto_ruta is distinct from new.foto_ruta);
  end if;
  return new;
end
$$;
create trigger z_al_perfil after insert or update or delete on public.motos for each row execute function private.motos_al_perfil();

-- Y lo que se cambia en el perfil (la app de siempre, el alta por invitación, el laboratorio), a la moto principal.
create function private.perfiles_a_motos()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.moto is not distinct from old.moto and new.moto_tipo is not distinct from old.moto_tipo
     and new.moto_foto_ruta is not distinct from old.moto_foto_ruta then
    return new;
  end if;
  if new.moto is null and new.moto_tipo is null and new.moto_foto_ruta is null then
    delete from public.motos where usuario_id = new.id and principal;
  elsif exists (select 1 from public.motos m where m.usuario_id = new.id and m.principal) then
    update public.motos set nombre = new.moto, tipo = new.moto_tipo, foto_ruta = new.moto_foto_ruta
     where usuario_id = new.id and principal
       and (nombre is distinct from new.moto or tipo is distinct from new.moto_tipo or foto_ruta is distinct from new.moto_foto_ruta);
  else
    insert into public.motos (usuario_id, nombre, tipo, foto_ruta, principal)
    values (new.id, new.moto, new.moto_tipo, new.moto_foto_ruta, true);
  end if;
  return new;
end
$$;
create trigger z_a_motos after insert or update of moto, moto_tipo, moto_foto_ruta on public.perfiles
  for each row execute function private.perfiles_a_motos();

-- Las motos que ya había.
insert into public.motos (usuario_id, nombre, tipo, foto_ruta, principal)
select p.id, p.moto, p.moto_tipo, p.moto_foto_ruta, true
  from public.perfiles p
 where p.moto is not null or p.moto_tipo is not null or p.moto_foto_ruta is not null;

-- ---------------------------------------------------------------------------------------------- Quién las ve y las toca
alter table public.motos enable row level security;
create policy "las mías y las de mis clubes" on public.motos for select to authenticated
  using (usuario_id = (select auth.uid()) or private.comparte_club(usuario_id));
create policy "añado las mías" on public.motos for insert to authenticated
  with check (usuario_id = (select auth.uid()));
create policy "cambio las mías" on public.motos for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "quito las mías" on public.motos for delete to authenticated
  using (usuario_id = (select auth.uid()));
revoke all on public.motos from anon, authenticated;
grant select, delete on public.motos to authenticated;
grant insert (usuario_id, nombre, tipo, foto_ruta, principal) on public.motos to authenticated;
grant update (nombre, tipo, foto_ruta, principal) on public.motos to authenticated;
grant all on public.motos to service_role;

-- Con varias motos caben más fotos propias: la cara y una por moto, con margen para cambiarlas.
create or replace function private.me_cabe_otra_foto()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.imagenes i where i.ruta like 'u/' || (select auth.uid())::text || '/%') < 14
$$;

-- ---------------------------------------------------------------------------------------------- Salidas por tipo de moto
-- Igual que en la migración 35, pero vale cualquiera de las motos de la persona.
create or replace function private.asistencias_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
  v_tipo public.tipo_moto;
  v_lista boolean := coalesce(current_setting('jauria.lista', true), '') = 'si';
begin
  if tg_op = 'UPDATE' then
    if new.salida_id <> old.salida_id or new.usuario_id <> old.usuario_id or new.club_id <> old.club_id then
      raise exception 'Un registro no puede pasar a otro club.' using hint = 'JAU010';
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    select * into v_salida from public.salidas s where s.id = old.salida_id for update;
    if v_salida.id is not null and v_salida.fecha < now() and (select auth.uid()) is not null then
      raise exception 'La salida ya ha pasado: la lista no se toca.' using hint = 'JAU022';
    end if;
    -- Quien se borra deja de contar como llegado.
    delete from public.llegadas l where l.salida_id = old.salida_id and l.usuario_id = old.usuario_id;
    return old;
  end if;

  select * into v_salida from public.salidas s where s.id = new.salida_id for update;
  if v_salida.id is null then
    return new;
  end if;
  new.club_id := v_salida.club_id;
  -- Al pasar lista se añade a quien vino sin apuntarse: ahí no valen las reglas de apuntarse.
  if v_lista then
    return new;
  end if;
  if v_salida.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if v_salida.fecha < now() then
    raise exception 'La salida ya ha pasado.' using hint = 'JAU022';
  end if;
  if v_salida.plazas is not null and v_salida.apuntados >= v_salida.plazas then
    raise exception 'No quedan plazas en esta salida.' using hint = 'JAU020';
  end if;
  if cardinality(v_salida.tipos_moto) > 0 and (select auth.uid()) is not null then
    -- Vale cualquiera de sus motos, no solo la principal.
    if not exists (select 1 from public.motos mo where mo.usuario_id = new.usuario_id and mo.tipo is not null) then
      raise exception 'Esta salida es solo para ciertos tipos de moto. Pon el tipo de la tuya en tu perfil.' using hint = 'JAU025';
    end if;
    if not exists (select 1 from public.motos mo where mo.usuario_id = new.usuario_id and mo.tipo = any (v_salida.tipos_moto)) then
      raise exception 'Esta salida es solo para ciertos tipos de moto y ninguna de las tuyas está entre ellos.' using hint = 'JAU025';
    end if;
  end if;
  return new;
end
$$;


-- ---------------------------------------------------------------------------------------------- Moderación
-- Igual que en la migración 35; «retirar sus textos» quita también el nombre de sus otras motos.
create or replace function public.moderar_perfil(p_usuario uuid, p_foto boolean, p_moto boolean, p_textos boolean)
returns table (foto text, moto_foto text)
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_club uuid;
  v_foto text;
  v_moto text;
begin
  select m.club_id into v_club from public.miembros m
   where m.usuario_id = p_usuario and m.activo and private.puede('socios.gestionar', m.club_id)
   limit 1;
  if v_yo is null or (v_club is null and not private.es_admin()) then
    raise exception 'Solo la junta de su club o la administración retiran lo de un perfil.' using hint = 'JAU033';
  end if;
  select p.foto_ruta, p.moto_foto_ruta into v_foto, v_moto from public.perfiles p where p.id = p_usuario;
  update public.perfiles set
    foto_ruta = case when p_foto then null else foto_ruta end,
    moto_foto_ruta = case when p_moto then null else moto_foto_ruta end,
    mote = case when p_textos then null else mote end,
    sobre_mi = case when p_textos then null else sobre_mi end,
    moto = case when p_textos then null else moto end
  where id = p_usuario;
  if p_textos then
    update public.motos set nombre = null where usuario_id = p_usuario and nombre is not null;
  end if;
  insert into public.registro_moderacion (club_id, quien, que, sobre, detalle)
  values (v_club, v_yo, 'Retirar del perfil', p_usuario,
          concat_ws(', ', case when p_foto then 'foto' end, case when p_moto then 'foto de la moto' end, case when p_textos then 'textos' end));
  return query select case when p_foto then v_foto end, case when p_moto then v_moto end;
end
$$;
