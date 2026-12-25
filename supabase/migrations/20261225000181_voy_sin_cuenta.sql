-- «Voy» sin cuenta (25/12/2026). Nueve de los doce clubes y grupos de pruebas tienen una o dos personas dentro: quien
-- organiza manda la salida por WhatsApp y sus amigos no se crean la cuenta para contestar. Con el enlace de entrada de
-- una salida (`/c/<club>/entra/<secreto>?salida=<id>`) dicen que van con su nombre y nada más.
--   · No son `asistencias`: ni puntos, ni plazas, ni abren la ruta, ni ven nada de dentro.
--   · Solo en salidas por hacer, sin inscripción, sin plazas contadas y para cualquier moto (lo demás pide datos).
--   · Se apuntan y se borran solo por el servidor (control antirrobots y clave de servicio).
--   · El nombre se borra a los 7 días de la salida.
--
-- Errores nuevos (HINT):
--   JAU161  A esta salida no se puede apuntar nadie sin cuenta (o el enlace ya no vale).
--   JAU162  Ya hay 20 personas sin cuenta en la salida.
--   JAU163  El nombre no vale.

create table public.van_sin_cuenta (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id) on delete cascade,
  salida_id uuid not null references public.salidas (id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 2 and 60),
  -- El secreto que se queda en su móvil: con él ve que va y se borra. Nadie más lo lee.
  clave uuid not null default gen_random_uuid(),
  creado_en timestamptz not null default now()
);
comment on table public.van_sin_cuenta is 'Quien ha dicho «Voy» a una salida desde el enlace, sin cuenta. Se borra a los 7 días de la salida.';
create index van_sin_cuenta_salida_idx on public.van_sin_cuenta (salida_id);
create index van_sin_cuenta_club_idx on public.van_sin_cuenta (club_id);

alter table public.van_sin_cuenta enable row level security;
revoke all on public.van_sin_cuenta from anon, authenticated;
grant select (id, club_id, salida_id, nombre, creado_en) on public.van_sin_cuenta to authenticated;
grant delete on public.van_sin_cuenta to authenticated;
create policy "ver quien va sin cuenta" on public.van_sin_cuenta for select to authenticated
  using (club_id = any ((select private.clubes_con('privado.ver'))::uuid[]));
create policy "quita quien lleva la salida" on public.van_sin_cuenta for delete to authenticated
  using (club_id = any ((select private.clubes_con('salidas.organizar'))::uuid[])
         or (club_id = any ((select private.clubes_con('salidas.proponer'))::uuid[])
             and exists (select 1 from public.salidas s where s.id = salida_id and s.creado_por = (select auth.uid()))));

-- ¿Admite esta salida a gente sin cuenta con este enlace?
create function private.admite_sin_cuenta(p_token text, p_salida uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.salidas s
    join public.enlaces_entrada e on e.club_id = s.club_id
    join public.clubes c on c.id = s.club_id
    where s.id = p_salida and length(p_token) = 64 and e.token = p_token and private.enlace_entrada_vigente(e) and c.activo
      and s.estado = 'programada' and s.fecha > now() and not s.inscripcion and s.plazas is null and s.tipos_moto = '{}'
  )
$$;
revoke all on function private.admite_sin_cuenta(text, uuid) from public, anon, authenticated;

-- Con la clave que ya tenía en su móvil, se le cambia el nombre en vez de apuntarle dos veces.
create function public.voy_sin_cuenta(p_token text, p_salida uuid, p_nombre text, p_clave uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_club uuid;
  v_clave uuid;
  v_nombre text := btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g'));
begin
  if not private.admite_sin_cuenta(p_token, p_salida) then
    raise exception 'A esta salida ya no te puedes apuntar desde aquí. Pregunta a quien te pasó el enlace.' using hint = 'JAU161';
  end if;
  if char_length(v_nombre) not between 2 and 60 or private.nombre_feo(v_nombre, true) then
    raise exception 'Escribe tu nombre, como te conocen.' using hint = 'JAU163';
  end if;
  -- La fila de la salida hace de candado: dos a la vez no se saltan el tope.
  select s.club_id into v_club from public.salidas s where s.id = p_salida for update;
  update public.van_sin_cuenta v set nombre = v_nombre where v.salida_id = p_salida and v.clave = p_clave returning v.clave into v_clave;
  if v_clave is not null then
    return v_clave;
  end if;
  if (select count(*) from public.van_sin_cuenta v where v.salida_id = p_salida) >= 20 then
    raise exception 'Ya hay mucha gente apuntada sin cuenta. Créate la tuya aquí abajo y te apuntas.' using hint = 'JAU162';
  end if;
  insert into public.van_sin_cuenta (club_id, salida_id, nombre) values (v_club, p_salida, v_nombre) returning clave into v_clave;
  return v_clave;
end
$$;
revoke all on function public.voy_sin_cuenta(text, uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.voy_sin_cuenta(text, uuid, text, uuid) to service_role;

-- La salida del enlace, para quien no tiene cuenta: qué es y cuándo (el sitio, no: como en `que_te_espera`), cuántos van
-- y, con la clave de su móvil, su nombre. Una cancelada o ya hecha se dice, para que nadie se presente. Quien ya dijo
-- «Voy» la sigue viendo aunque el enlace se haya cerrado o cambiado: tiene que poder borrarse y saber si se cancela.
create function public.salida_del_enlace(p_token text, p_salida uuid, p_clave uuid default null)
returns table (titulo text, fecha timestamptz, estado text, van int, admite boolean, mi_nombre text)
language sql stable security definer set search_path = '' as $$
  select s.titulo, s.fecha, s.estado,
         s.apuntados + (select count(*)::int from public.van_sin_cuenta v where v.salida_id = s.id),
         private.admite_sin_cuenta(p_token, p_salida), mia.nombre
  from public.salidas s
  join public.clubes c on c.id = s.club_id and c.activo
  left join public.van_sin_cuenta mia on mia.salida_id = s.id and mia.clave = p_clave
  where s.id = p_salida
    and (mia.id is not null
         or exists (select 1 from public.enlaces_entrada e
                     where e.club_id = s.club_id and length(p_token) = 64 and e.token = p_token and private.enlace_entrada_vigente(e)))
$$;
revoke all on function public.salida_del_enlace(text, uuid, uuid) from public;
grant execute on function public.salida_del_enlace(text, uuid, uuid) to anon, authenticated, service_role;

create function public.ya_no_voy_sin_cuenta(p_salida uuid, p_clave uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.van_sin_cuenta v where v.salida_id = p_salida and v.clave = p_clave
$$;
revoke all on function public.ya_no_voy_sin_cuenta(uuid, uuid) from public, anon, authenticated;
grant execute on function public.ya_no_voy_sin_cuenta(uuid, uuid) to service_role;

-- A quien creó la salida, en la campana y en el móvil. Se va al abrir la salida, como los demás.
create or replace function private.avisos_de_inscrito(p_club uuid)
returns table (tipo text, ref uuid, titulo text, cuantos int, ultimo timestamptz)
language sql stable security definer set search_path = '' as $$
  select case when v.club_id is null then '' else 'visita_' end || case when s.estado = 'cancelada' then 'cancelada' else 'cambiada' end,
         s.id, s.titulo, 1, x.en
  from public.inscripciones i
  join public.salidas s on s.id = i.salida_id
  left join private.visitas v on v.inscripcion_id = i.id
  cross join lateral (select case when s.estado = 'cancelada' then s.cancelada_en else s.cambiada_en end as en) x
  where i.usuario_id = (select auth.uid()) and coalesce(v.club_id, s.club_id) = p_club
    and (s.estado = 'cancelada' or (s.estado = 'programada' and s.fecha > now() and s.cambiada_por is distinct from i.usuario_id))
    -- «Con otros clubes» la enseña hasta 12 horas después: más tarde, el aviso no llevaría a ningún sitio.
    and (v.club_id is null or s.fecha > now() - interval '12 hours')
    and x.en > now() - interval '30 days' and x.en > i.creada_en
    and x.en > coalesce((select c.visto_en from public.chat_vistos c
                          where c.usuario_id = i.usuario_id and c.canal = 'salida' and c.ref = s.id), '-infinity')
    -- Si además va apuntado, ya le sale el de siempre.
    and not exists (select 1 from public.asistencias a where a.salida_id = s.id and a.usuario_id = i.usuario_id)
  union all
  select 'va_sin_cuenta', s.id, s.titulo, count(*)::int, max(n.creado_en)
  from public.van_sin_cuenta n
  join public.salidas s on s.id = n.salida_id
  where s.club_id = p_club and s.creado_por = (select auth.uid()) and s.estado = 'programada' and s.fecha > now()
    and exists (select 1 from public.miembros m where m.club_id = p_club and m.usuario_id = s.creado_por and m.activo)
    and n.creado_en > coalesce((select c.visto_en from public.chat_vistos c
                                 where c.usuario_id = s.creado_por and c.canal = 'salida' and c.ref = s.id), '-infinity')
  group by s.id, s.titulo
$$;

-- Un toque al móvil cada diez minutos por salida como mucho: quien juega con «Voy» y «Ya no voy» no hace sonar el móvil
-- de nadie sin parar. En la campana salen todos igual.
create table private.toques_sin_cuenta (
  salida_id uuid primary key references public.salidas (id) on delete cascade,
  en timestamptz not null default now()
);
revoke all on private.toques_sin_cuenta from public, anon, authenticated;

create function private.empujar_va_sin_cuenta()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_quien uuid;
begin
  select m.usuario_id into v_quien from public.salidas s
  join public.miembros m on m.club_id = s.club_id and m.usuario_id = s.creado_por and m.activo
  where s.id = new.salida_id;
  if v_quien is null then
    return null;
  end if;
  insert into private.toques_sin_cuenta as t (salida_id) values (new.salida_id)
  on conflict (salida_id) do update set en = now() where t.en < now() - interval '10 minutes';
  if found then
    perform private.empujar(new.club_id, array[v_quien]);
  end if;
  return null;
end
$$;
revoke all on function private.empujar_va_sin_cuenta() from public, anon, authenticated;
create trigger zz_empujar after insert on public.van_sin_cuenta for each row execute function private.empujar_va_sin_cuenta();

create trigger zz_registro_admin after delete on public.van_sin_cuenta for each row execute function private.anotar_admin_en_club('quien va sin cuenta', 'salidas.organizar');

select cron.schedule('jauria-borrar-van-sin-cuenta', '52 3 * * *',
  $$delete from public.van_sin_cuenta v using public.salidas s where s.id = v.salida_id and s.fecha < now() - interval '7 days'$$);
