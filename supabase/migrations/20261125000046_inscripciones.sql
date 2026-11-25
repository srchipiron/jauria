-- Migración 46: inscripciones a eventos y concentraciones.
--
-- Una salida oficial puede abrir inscripción: precio, cómo se paga (Bizum, transferencia… la app no cobra), plazas,
-- fecha límite y si se pide talla de camiseta y si se queda a comer o cenar. Se inscriben los socios desde la app y,
-- si la salida es abierta, cualquiera desde la web pública del club, sin cuenta.
--
-- `inscripciones`: una fila por inscripción (con sus acompañantes). Las ven y llevan quien organiza salidas y quien
-- gestiona socios (marcar «pagada», borrar); cada socio ve la suya. Los datos de la gente de fuera (nombre, teléfono,
-- email) solo los ve la organización y se borran solos 6 meses después del evento (tarea `jauria-borrar-inscripciones`).
-- Inscribirse va siempre por `public.inscribirse`, que lo comprueba todo.
--
-- Errores nuevos:
--   JAU110  La inscripción de esta salida no está abierta (o ya ha pasado la fecha límite).
--   JAU111  No quedan plazas en la inscripción.
--   JAU112  Ya estás inscrito en esta salida.
--   JAU113  Faltan datos de la inscripción (nombre y teléfono o email, talla válida…).
--   JAU114  Demasiadas inscripciones seguidas: espera un poco.
--   JAU115  Solo quien organiza salidas abre la inscripción, y solo en salidas oficiales.

alter table public.salidas
  add column inscripcion boolean not null default false,
  add column inscripcion_precio numeric(8, 2) check (inscripcion_precio is null or inscripcion_precio between 0 and 10000),
  add column inscripcion_pago text check (inscripcion_pago is null or length(inscripcion_pago) <= 300),
  add column inscripcion_plazas int check (inscripcion_plazas is null or inscripcion_plazas between 1 and 5000),
  add column inscripcion_hasta timestamptz,
  add column inscripcion_talla boolean not null default false,
  add column inscripcion_comida boolean not null default false;
comment on column public.salidas.inscripcion is 'La salida tiene inscripción (con precio, talla, comida…). Solo en salidas oficiales.';
grant select (inscripcion, inscripcion_precio, inscripcion_pago, inscripcion_plazas, inscripcion_hasta, inscripcion_talla, inscripcion_comida)
  on public.salidas to anon;

-- Solo quien organiza salidas abre o cambia la inscripción, y solo en una oficial.
create function private.salidas_inscripcion()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  if (tg_op = 'INSERT' and new.inscripcion)
     or (tg_op = 'UPDATE' and (new.inscripcion, new.inscripcion_precio, new.inscripcion_pago, new.inscripcion_plazas,
                               new.inscripcion_hasta, new.inscripcion_talla, new.inscripcion_comida)
                              is distinct from
                              (old.inscripcion, old.inscripcion_precio, old.inscripcion_pago, old.inscripcion_plazas,
                               old.inscripcion_hasta, old.inscripcion_talla, old.inscripcion_comida)) then
    if not private.puede('salidas.organizar', new.club_id) or (new.inscripcion and not new.oficial) then
      raise exception 'Solo quien organiza salidas abre la inscripción, y solo en salidas oficiales.' using hint = 'JAU115';
    end if;
  end if;
  return new;
end
$$;
create trigger a5_inscripcion before insert or update on public.salidas
  for each row execute function private.salidas_inscripcion();

create table public.inscripciones (
  id uuid primary key default gen_random_uuid(),
  salida_id uuid not null references public.salidas (id) on delete cascade,
  club_id uuid not null references public.clubes (id) on delete cascade,
  -- Socio con cuenta; nulo = alguien de fuera que se inscribe desde la web pública.
  usuario_id uuid references public.perfiles (id) on delete cascade,
  nombre text not null check (length(btrim(nombre)) between 2 and 100),
  telefono text check (telefono is null or length(telefono) <= 30),
  email text check (email is null or (length(email) <= 160 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  moto text check (moto is null or length(moto) <= 80),
  club_de_origen text check (club_de_origen is null or length(club_de_origen) <= 100),
  talla text check (talla is null or talla in ('XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL')),
  comida boolean not null default false,
  acompanantes int not null default 0 check (acompanantes between 0 and 3),
  nota text check (nota is null or length(nota) <= 300),
  pagada boolean not null default false,
  pagada_en timestamptz,
  creada_en timestamptz not null default now()
);
comment on table public.inscripciones is 'Inscripciones a salidas con inscripción. Las de fuera (sin usuario) guardan nombre y contacto: solo las ve la organización y se borran 6 meses después.';
create unique index inscripciones_socio_unico on public.inscripciones (salida_id, usuario_id) where usuario_id is not null;
create unique index inscripciones_email_unico on public.inscripciones (salida_id, lower(email)) where email is not null;
create index inscripciones_salida on public.inscripciones (salida_id, creada_en);
create index inscripciones_club on public.inscripciones (club_id);
create index inscripciones_usuario on public.inscripciones (usuario_id);

alter table public.inscripciones enable row level security;
grant select, delete on public.inscripciones to authenticated;

create policy "la organización y cada uno la suya" on public.inscripciones for select to authenticated
  using (
    usuario_id = (select auth.uid())
    or club_id = any ((select private.clubes_con('salidas.organizar'))::uuid[])
    or club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
  );
create policy "borra la organización o cada uno la suya antes del evento" on public.inscripciones for delete to authenticated
  using (
    club_id = any ((select private.clubes_con('salidas.organizar'))::uuid[])
    or club_id = any ((select private.clubes_con('socios.gestionar'))::uuid[])
    or (usuario_id = (select auth.uid()) and not pagada
        and exists (select 1 from public.salidas s where s.id = salida_id and s.fecha > now()))
  );

-- Personas que ocupa una inscripción: ella más sus acompañantes.
create function public.inscripcion_estado(p_salida uuid)
returns table (abierta boolean, ocupadas int, plazas int, mia uuid)
language sql stable security definer set search_path = '' as $$
  select s.inscripcion and s.estado = 'programada' and s.fecha > now()
           and (s.inscripcion_hasta is null or s.inscripcion_hasta > now()),
         coalesce((select sum(1 + i.acompanantes) from public.inscripciones i where i.salida_id = s.id), 0)::int,
         s.inscripcion_plazas,
         (select i.id from public.inscripciones i where i.salida_id = s.id and i.usuario_id = (select auth.uid()))
  from public.salidas s
  where s.id = p_salida
    and (s.abierta and exists (select 1 from public.clubes c where c.id = s.club_id and c.activo)
         or private.puede('privado.ver', s.club_id))
$$;
revoke execute on function public.inscripcion_estado(uuid) from public;
grant execute on function public.inscripcion_estado(uuid) to anon, authenticated;

create function public.inscribirse(
  p_salida uuid, p_nombre text, p_telefono text, p_email text, p_moto text, p_club_de_origen text,
  p_talla text, p_comida boolean, p_acompanantes int, p_nota text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_s public.salidas;
  v_yo uuid := (select auth.uid());
  v_socio boolean;
  v_ocupadas int;
  v_id uuid;
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_telefono text := nullif(btrim(coalesce(p_telefono, '')), '');
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_acomp int := coalesce(p_acompanantes, 0);
begin
  select * into v_s from public.salidas s where s.id = p_salida for update;
  if v_s.id is null or not v_s.inscripcion or v_s.estado <> 'programada' or v_s.fecha <= now()
     or (v_s.inscripcion_hasta is not null and v_s.inscripcion_hasta <= now())
     or not exists (select 1 from public.clubes c where c.id = v_s.club_id and c.activo) then
    raise exception 'La inscripción de esta salida no está abierta.' using hint = 'JAU110';
  end if;
  v_socio := v_yo is not null and private.puede('privado.ver', v_s.club_id);
  -- La gente de fuera solo en salidas abiertas.
  if not v_socio and not v_s.abierta then
    raise exception 'La inscripción de esta salida no está abierta.' using hint = 'JAU110';
  end if;
  if length(v_nombre) < 2 or length(v_nombre) > 100 or v_acomp not between 0 and 3
     or (p_talla is not null and p_talla not in ('XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'))
     or (v_s.inscripcion_talla and p_talla is null)
     or (not v_socio and v_telefono is null and v_email is null) then
    raise exception 'Faltan datos de la inscripción: nombre, un teléfono o un email y, si se pide, la talla.' using hint = 'JAU113';
  end if;
  if v_socio and exists (select 1 from public.inscripciones i where i.salida_id = p_salida and i.usuario_id = v_yo) then
    raise exception 'Ya estás inscrito en esta salida.' using hint = 'JAU112';
  end if;
  if v_email is not null and exists (select 1 from public.inscripciones i where i.salida_id = p_salida and lower(i.email) = v_email) then
    raise exception 'Ya hay una inscripción con ese email en esta salida.' using hint = 'JAU112';
  end if;
  -- Freno a quien rellena el formulario sin parar: 20 inscripciones de fuera por salida cada 10 minutos.
  if not v_socio and (select count(*) from public.inscripciones i where i.salida_id = p_salida and i.usuario_id is null
                      and i.creada_en > now() - interval '10 minutes') >= 20 then
    raise exception 'Demasiadas inscripciones seguidas. Espera unos minutos y vuelve a intentarlo.' using hint = 'JAU114';
  end if;
  select coalesce(sum(1 + i.acompanantes), 0) into v_ocupadas from public.inscripciones i where i.salida_id = p_salida;
  if v_s.inscripcion_plazas is not null and v_ocupadas + 1 + v_acomp > v_s.inscripcion_plazas then
    raise exception 'No quedan plazas en la inscripción.' using hint = 'JAU111';
  end if;

  insert into public.inscripciones (salida_id, club_id, usuario_id, nombre, telefono, email, moto, club_de_origen, talla, comida, acompanantes, nota)
  values (p_salida, v_s.club_id, case when v_socio then v_yo end, v_nombre, left(v_telefono, 30), v_email,
          nullif(left(btrim(coalesce(p_moto, '')), 80), ''), nullif(left(btrim(coalesce(p_club_de_origen, '')), 100), ''),
          case when v_s.inscripcion_talla then p_talla end, v_s.inscripcion_comida and coalesce(p_comida, false), v_acomp,
          nullif(left(btrim(coalesce(p_nota, '')), 300), ''))
  returning id into v_id;
  -- Un socio que se inscribe queda también apuntado a la salida (con sus reglas: plazas, tipo de moto…).
  if v_socio and private.puede('salidas.apuntarse', v_s.club_id) then
    insert into public.asistencias (salida_id, usuario_id, club_id) values (p_salida, v_yo, v_s.club_id)
    on conflict (salida_id, usuario_id) do nothing;
  end if;
  return v_id;
end
$$;
revoke execute on function public.inscribirse(uuid, text, text, text, text, text, text, boolean, int, text) from public;
grant execute on function public.inscribirse(uuid, text, text, text, text, text, text, boolean, int, text) to anon, authenticated;

-- Marcar (o desmarcar) que una inscripción está pagada: la organización.
create function public.marcar_inscripcion_pagada(p_inscripcion uuid, p_pagada boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_club uuid;
begin
  select i.club_id into v_club from public.inscripciones i where i.id = p_inscripcion;
  if v_club is null or not (private.puede('salidas.organizar', v_club) or private.puede('socios.gestionar', v_club)) then
    raise exception 'Solo quien organiza salidas lleva los pagos de las inscripciones.' using hint = 'JAU115';
  end if;
  update public.inscripciones
     set pagada = p_pagada, pagada_en = case when p_pagada then coalesce(pagada_en, now()) end
   where id = p_inscripcion;
end
$$;
revoke execute on function public.marcar_inscripcion_pagada(uuid, boolean) from public, anon;
grant execute on function public.marcar_inscripcion_pagada(uuid, boolean) to authenticated;

-- Los datos de la gente de fuera no se guardan para siempre: 6 meses después del evento se borran.
select cron.schedule('jauria-borrar-inscripciones', '45 3 * * *',
  $$delete from public.inscripciones i using public.salidas s
    where s.id = i.salida_id and s.fecha < now() - interval '6 months'$$);
