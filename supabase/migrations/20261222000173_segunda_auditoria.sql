-- Segunda auditoría del 22/12/2026 (v0.89.64): reglas que fallaban al juntar dos pantallas o al pasar los meses.
-- 1. Salidas: llegadas de una fecha vieja, plazas, quien se va, y salidas de quien ya no está.
-- 2. Club y grupo: enlace de entrada, rutas libres y plan al cambiar de tipo.
-- 3. Libro de socios y carné de quien vuelve.
-- 4. Cuentas: cada pago, en su año.
-- 5. Planes: grupos de más de 15, borrar un pago y pagos repetidos.
-- 6. Alta: quien vuelve al correo pasadas dos semanas entra igual. Ranking: el total cuadra con el historial. Limpieza.

-- ---------------------------------------------------------------- 1. Salidas
-- Quien llegó y luego la salida se aplazó no ha llegado a la nueva. («Estoy aquí» vale desde 2 horas antes, así que
-- retrasarla media hora no quita a quien ya está allí.)
create or replace function private.salidas_llegadas_de_otro_dia()
returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  delete from public.llegadas l where l.salida_id = new.id and l.llegado_en < new.fecha - interval '2 hours';
  return null;
end
$$;
revoke all on function private.salidas_llegadas_de_otro_dia() from public;
create trigger z_llegadas_de_otro_dia after update of fecha on public.salidas
  for each row when (new.fecha > old.fecha) execute function private.salidas_llegadas_de_otro_dia();

-- Si quien la creó ya no está en el club, vale con que llegue la gente: nadie más podía «abrirla» y se cancelaba sola.
CREATE OR REPLACE FUNCTION private.cancelar_salidas_sin_abrir()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_n int;
begin
  -- Sin abrir por quien la creó, o con menos de 2 llegados: cancelada.
  update public.salidas s
     set estado = 'cancelada'
   where s.estado = 'programada' and s.abrir_obligatorio
     and s.fecha < now() - interval '1 hour' and s.fecha > now() - interval '7 days'
     and (
       (select count(*) from public.llegadas l where l.salida_id = s.id) < 2
       or not exists (
         select 1 from public.llegadas l
          where l.salida_id = s.id and l.donde = 'encuentro' and (l.usuario_id = s.creado_por or s.creado_por is null
                 or not exists (select 1 from public.miembros m where m.club_id = s.club_id and m.usuario_id = s.creado_por and m.activo))
       )
     );
  get diagnostics v_n = row_count;
  -- En las que siguen en pie, la lista se pasa sola: fue quien llegó; quien no, no.
  update public.asistencias a
     set fue = exists (select 1 from public.llegadas l where l.salida_id = a.salida_id and l.usuario_id = a.usuario_id)
    from public.salidas s
   where s.id = a.salida_id and s.estado = 'programada' and s.abrir_obligatorio
     and s.fecha < now() - interval '1 hour' and s.fecha > now() - interval '7 days'
     and a.fue is distinct from exists (select 1 from public.llegadas l where l.salida_id = a.salida_id and l.usuario_id = a.usuario_id);
  return v_n;
end
$function$;

-- Las plazas no bajan de las ocupadas, contando a los inscritos (antes solo miraba a los apuntados).
create or replace function private.salidas_plazas_ocupadas()
returns trigger language plpgsql security definer set search_path to ''
as $$
declare
  v_n int;
begin
  if new.plazas is not null and new.plazas < coalesce(old.plazas, 2147483647) then
    v_n := private.plazas_ocupadas(new.id);
    if new.plazas < v_n then
      raise exception 'Ya hay % plazas ocupadas: no pueden quedar por debajo.', v_n using hint = 'JAU023';
    end if;
  end if;
  if new.inscripcion_plazas is not null and new.inscripcion_plazas < coalesce(old.inscripcion_plazas, 2147483647) then
    select coalesce(sum(1 + i.acompanantes), 0) into v_n from public.inscripciones i where i.salida_id = new.id;
    if new.inscripcion_plazas < v_n then
      raise exception 'Ya hay % inscritos: sus plazas no pueden quedar por debajo.', v_n using hint = 'JAU023';
    end if;
  end if;
  return new;
end
$$;
revoke all on function private.salidas_plazas_ocupadas() from public;
create trigger b_plazas_ocupadas before update of plazas, inscripcion_plazas on public.salidas
  for each row execute function private.salidas_plazas_ocupadas();

-- Quien se va suelta también su inscripción sin pagar, su visita a otro club y su sitio en la lista de espera.
CREATE OR REPLACE FUNCTION private.miembros_tras_baja()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if (old.activo and not new.activo) or (new.rol = 'simpatizante' and old.rol <> 'simpatizante') then
    delete from public.asistencias a using public.salidas s
     where a.salida_id = s.id and s.club_id = new.club_id and a.usuario_id = new.usuario_id and s.fecha > now();
    delete from public.salida_interesados i using public.salidas s
     where i.salida_id = s.id and s.club_id = new.club_id and i.usuario_id = new.usuario_id and s.fecha > now();
    delete from public.salida_espera e using public.salidas s
     where e.salida_id = s.id and s.club_id = new.club_id and e.usuario_id = new.usuario_id and s.fecha > now();
  end if;
  if old.activo and not new.activo then
    -- Las pagadas se quedan: el dinero ya está en la caja y lo arregla quien organiza.
    delete from public.inscripciones i using public.salidas s
     where i.salida_id = s.id and i.usuario_id = new.usuario_id and not i.pagada and s.fecha > now()
       and (s.club_id = new.club_id
            or exists (select 1 from private.visitas v where v.inscripcion_id = i.id and v.club_id = new.club_id));
    -- Si un día vuelve, entra como cualquiera: sin los permisos sueltos ni la llave de antes.
    delete from public.permisos_miembro where club_id = new.club_id and usuario_id = new.usuario_id;
    delete from public.sede_llaves where club_id = new.club_id and usuario_id = new.usuario_id;
    update public.miembros set carne_token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
     where club_id = new.club_id and usuario_id = new.usuario_id;
  end if;
  return null;
end
$function$;

-- Dejar de ir se puede siempre, aunque su club ya no esté en la salida o la persona ya no esté en el club.
CREATE OR REPLACE FUNCTION public.ir_de_visita(p_club uuid, p_salida uuid, p_voy boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_yo uuid := (select auth.uid());
  v_s public.salidas;
  v_id uuid;
begin
  if not p_voy then
    delete from public.inscripciones i using private.visitas v
    where v.inscripcion_id = i.id and v.salida_id = p_salida and i.usuario_id = v_yo and not i.pagada;
    return;
  end if;
  if v_yo is null or not private.puede('salidas.apuntarse', p_club)
     or not exists (select 1 from private.salida_clubes x where x.salida_id = p_salida and x.club_id = p_club and x.estado = 'acepta') then
    raise exception 'Esa salida no está abierta a tu club.' using hint = 'JAU131';
  end if;
  select * into v_s from public.salidas s where s.id = p_salida for update;
  if v_s.estado = 'cancelada' then
    raise exception 'La salida está cancelada.' using hint = 'JAU021';
  end if;
  if v_s.fecha < now() then
    raise exception 'La salida ya ha pasado.' using hint = 'JAU022';
  end if;
  if exists (select 1 from public.inscripciones i where i.salida_id = p_salida and i.usuario_id = v_yo) then
    return;
  end if;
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
$function$;

-- A quien va de visita, la salida cancelada le sigue saliendo (marcada): antes desaparecía sin decir nada.
CREATE OR REPLACE FUNCTION public.salidas_conjuntas(p_club uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  where x.club_id = p_club and s.fecha > now() - interval '12 hours' and (s.estado <> 'cancelada'
         or exists (select 1 from public.inscripciones i where i.salida_id = s.id and i.usuario_id = (select auth.uid())))
    and ((x.estado = 'acepta' and private.puede('salidas.apuntarse', p_club))
         or (x.estado = 'invitado' and private.puede('salidas.organizar', p_club)))
$function$;

-- ---------------------------------------------------------------- 2. Club y grupo
-- El enlace de entrada mete a la gente con lo que toca a cada tipo: en un club, de aspirante; en un grupo, de miembro.
create or replace function private.enlace_al_cambiar_de_tipo()
returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  update public.enlaces_entrada set rol = (case when new.tipo = 'grupo' then 'socio' else 'aspirante' end)::public.rol_club
   where club_id = new.id;
  return null;
end
$$;
revoke all on function private.enlace_al_cambiar_de_tipo() from public;
create trigger z_enlace_al_cambiar_de_tipo after update of tipo on public.clubes
  for each row when (new.tipo is distinct from old.tipo) execute function private.enlace_al_cambiar_de_tipo();
update public.enlaces_entrada e set rol = (case when c.tipo = 'grupo' then 'socio' else 'aspirante' end)::public.rol_club
  from public.clubes c where c.id = e.club_id and e.rol <> (case when c.tipo = 'grupo' then 'socio' else 'aspirante' end)::public.rol_club;

-- Las rutas libres que pasaron a contar por hacerse grupo vuelven a ser libres si vuelve a ser club.
create table private.salidas_eran_libres (salida_id uuid primary key references public.salidas (id) on delete cascade);
revoke all on private.salidas_eran_libres from anon, authenticated;

CREATE OR REPLACE FUNCTION private.clubes_al_ser_grupo()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- La misma marca que usa «Hacer oficial»: sin ella, la regla de las salidas no deja cambiar `oficial` (JAU028).
  perform set_config('jauria.oficializar', 'si', true);
  insert into private.salidas_eran_libres (salida_id)
    select s.id from public.salidas s where s.club_id = new.id and not s.oficial on conflict do nothing;
  update public.salidas set oficial = true where club_id = new.id and not oficial;
  perform set_config('jauria.oficializar', '', true);
  return null;
end
$function$;

CREATE OR REPLACE FUNCTION private.clubes_al_ser_club()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform set_config('jauria.oficializar', 'si', true);
  update public.salidas s set oficial = false, abierta = false
   where s.club_id = new.id and s.oficial
     and ((not s.con_organizador and s.fecha_puesta_en > s.fecha - interval '24 hours')
          or exists (select 1 from private.salidas_eran_libres e where e.salida_id = s.id));
  delete from private.salidas_eran_libres e using public.salidas s where s.id = e.salida_id and s.club_id = new.id;
  perform set_config('jauria.oficializar', '', true);
  return null;
end
$function$;

-- Un grupo que se hace club desde mayo de 2027 tiene su mes de prueba, como un club nuevo. Una sola vez.
alter table public.suscripciones add column prueba_de_club boolean not null default false;
update public.suscripciones su set prueba_de_club = true from public.clubes c where c.id = su.club_id and c.tipo = 'club';

CREATE OR REPLACE FUNCTION private.suscripcion_inicial()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  insert into public.suscripciones (club_id, plan, prueba_de_club, prueba_hasta)
  values (new.id, case when new.tipo = 'grupo' then 'gratis' else 'club' end, new.tipo = 'club',
          case when private.hoy() >= date '2027-05-01' then private.hoy() + 30 end)
  on conflict (club_id) do nothing;
  return new;
end
$function$;

CREATE OR REPLACE FUNCTION private.plan_al_cambiar_de_tipo()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.tipo = 'grupo' then
    update public.suscripciones set plan = 'gratis', cambiada_en = now()
      where club_id = new.id and plan = 'club' and importe_anual is null;
  else
    update public.suscripciones set plan = 'club', cambiada_en = now()
      where club_id = new.id and plan in ('gratis', 'grupo') and importe_anual is null;
    update public.suscripciones
       set prueba_hasta = case when private.hoy() >= date '2027-05-01' and pagado_hasta is null
                               then greatest(prueba_hasta, private.hoy() + 30) else prueba_hasta end,
           prueba_de_club = true
     where club_id = new.id and not prueba_de_club;
  end if;
  return null;
end
$function$;

-- ---------------------------------------------------------------- 3. Quien vuelve
-- `alta_en` es la primera vez (antigüedad, rangos). `vuelta_en`, cuándo volvió: de lo de en medio no debe nada.
alter table public.miembros add column vuelta_en timestamptz;
grant select (vuelta_en) on public.miembros to authenticated;
create or replace function private.miembros_vuelta()
returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  new.vuelta_en := case when new.activo and not old.activo then now() else old.vuelta_en end;
  return new;
end
$$;
revoke all on function private.miembros_vuelta() from public;
create trigger b_vuelta before update on public.miembros for each row execute function private.miembros_vuelta();
create or replace function private.miembros_sin_vuelta_al_entrar()
returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  new.vuelta_en := null;
  return new;
end
$$;
revoke all on function private.miembros_sin_vuelta_al_entrar() from public;
create trigger b_sin_vuelta before insert on public.miembros for each row execute function private.miembros_sin_vuelta_al_entrar();

CREATE OR REPLACE FUNCTION private.libro_socios_al_dia(p_club uuid, p_usuario uuid, p_se_va boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_m public.miembros;
  v_abierta public.libro_socios;
  v_hoy date := (now() at time zone 'Europe/Madrid')::date;
  v_es_socio boolean;
begin
  if not exists (select 1 from public.clubes c where c.id = p_club and c.tipo = 'club') then
    return;
  end if;
  select * into v_m from public.miembros m where m.club_id = p_club and m.usuario_id = p_usuario;
  v_es_socio := not p_se_va and v_m.usuario_id is not null and v_m.activo and v_m.rol not in ('aspirante', 'simpatizante');
  select * into v_abierta from public.libro_socios l where l.club_id = p_club and l.usuario_id = p_usuario and l.baja is null;

  if v_es_socio and v_abierta.id is null then
    -- Un candado por club para que dos altas a la vez no se lleven el mismo número.
    perform pg_advisory_xact_lock(hashtext('libro_socios:' || p_club::text));
    insert into public.libro_socios (club_id, numero, usuario_id, nombre, rol, alta)
    values (p_club, coalesce((select max(l.numero) from public.libro_socios l where l.club_id = p_club), 0) + 1, p_usuario,
            coalesce((select p.nombre from public.perfiles p where p.id = p_usuario), 'Sin nombre'), v_m.rol,
            -- Quien ya estuvo y se fue tiene su fila cerrada: esta empieza el día que vuelve.
            case when exists (select 1 from public.libro_socios l where l.club_id = p_club and l.usuario_id = p_usuario)
                 then v_hoy else least(v_hoy, (v_m.alta_en at time zone 'Europe/Madrid')::date) end);
  elsif v_es_socio then
    update public.libro_socios l
       set rol = v_m.rol, nombre = coalesce((select p.nombre from public.perfiles p where p.id = p_usuario), l.nombre)
     where l.id = v_abierta.id;
  elsif v_abierta.id is not null then
    update public.libro_socios l set baja = greatest(v_hoy, l.alta) where l.id = v_abierta.id;
  end if;
end
$function$;

update public.libro_socios l set alta = a.baja
  from (select l2.id, max(p.baja) as baja from public.libro_socios l2
        join public.libro_socios p on p.club_id = l2.club_id and p.usuario_id = l2.usuario_id and p.numero < l2.numero and p.baja is not null
        group by l2.id) a
 where a.id = l.id and l.alta < a.baja and (l.baja is null or l.baja >= a.baja);

CREATE OR REPLACE FUNCTION public.ver_carne(p_token text)
 RETURNS TABLE(club_nombre text, club_slug text, club_color text, club_logo text, club_tipo text, nombre text, mote text, foto_ruta text, moto text, rol rol_club, cargo text, alta_en timestamp with time zone, activo boolean, al_dia boolean, genero text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select c.nombre, c.slug, c.color, c.logo_ruta, c.tipo, p.nombre,
         case when m.activo and c.activo then p.mote end,
         case when m.activo and c.activo then p.foto_ruta end,
         case when m.activo and c.activo then p.moto end,
         m.rol, m.cargo, m.alta_en,
         m.activo and c.activo,
         not exists (select 1 from public.cuotas q
                     where q.club_id = c.id and q.vence is not null
                       and q.vence < (now() at time zone 'Europe/Madrid')::date
                       and q.vence >= (greatest(m.alta_en, m.vuelta_en) at time zone 'Europe/Madrid')::date
                       and not exists (select 1 from public.cuota_pagos pg where pg.cuota_id = q.id and pg.usuario_id = m.usuario_id)),
         case when m.activo and c.activo then p.genero end
  from public.miembros m
  join public.clubes c on c.id = m.club_id
  join public.perfiles p on p.id = m.usuario_id
  where length(p_token) = 64 and m.carne_token = p_token
$function$;

-- ---------------------------------------------------------------- 4. Cuentas: cada pago, en su año
-- Una cuota (o una salida con inscripción) era un solo apunte con la fecha del último pago: uno tardío en enero se llevaba
-- de año todo lo cobrado en diciembre, quizá con las cuentas ya aprobadas. Ahora hay un apunte por año.
drop index public.movimientos_automaticos;
create unique index movimientos_automaticos on public.movimientos (origen, origen_id, (extract(year from fecha))) where origen <> 'a_mano';
alter table private.pagos_sin_cuenta add column anio int;
update private.pagos_sin_cuenta set anio = extract(year from coalesce(ultimo, now()) at time zone 'Europe/Madrid')::int;
alter table private.pagos_sin_cuenta alter column anio set not null, drop constraint pagos_sin_cuenta_pkey, add primary key (origen, origen_id, anio);

create or replace function private.guardar_pago_sin_cuenta(p_origen text, p_id uuid, p_personas integer, p_cuando timestamptz)
returns void language sql security definer set search_path to ''
as $$
  insert into private.pagos_sin_cuenta as g (origen, origen_id, anio, personas, ultimo)
  values (p_origen, p_id, extract(year from coalesce(p_cuando, now()) at time zone 'Europe/Madrid')::int, p_personas, p_cuando)
  on conflict (origen, origen_id, anio) do update set personas = g.personas + excluded.personas, ultimo = greatest(g.ultimo, excluded.ultimo)
$$;

create or replace function private.cuenta_de_cuota(p_cuota uuid)
returns void language plpgsql security definer set search_path to ''
as $$
declare
  v_c public.cuotas;
  v_r record;
  v_anios int[] := '{}';
begin
  perform set_config('jauria.cuentas_solas', 'si', true);
  select * into v_c from public.cuotas c where c.id = p_cuota;
  if v_c.id is null then
    delete from private.pagos_sin_cuenta where origen = 'cuota' and origen_id = p_cuota;
  elsif v_c.importe > 0 then
    for v_r in
      select x.anio, sum(x.n)::int as n, max(x.dia) as dia from (
        select extract(year from p.pagada_en at time zone 'Europe/Madrid')::int as anio, 1 as n, (p.pagada_en at time zone 'Europe/Madrid')::date as dia
        from public.cuota_pagos p where p.cuota_id = p_cuota
        union all
        select g.anio, g.personas, (coalesce(g.ultimo, now()) at time zone 'Europe/Madrid')::date
        from private.pagos_sin_cuenta g where g.origen = 'cuota' and g.origen_id = p_cuota
      ) x group by x.anio having sum(x.n) > 0
    loop
      v_anios := v_anios || v_r.anio;
      insert into public.movimientos (club_id, tipo, fecha, concepto, categoria, importe, origen, origen_id, anotado_por)
      values (v_c.club_id, 'ingreso', v_r.dia,
              left(v_c.nombre, 100) || ' · ' || v_r.n || case when v_r.n = 1 then ' pago' else ' pagos' end,
              'cuotas', least(v_r.n * v_c.importe, 1000000), 'cuota', p_cuota, null)
      on conflict (origen, origen_id, (extract(year from fecha))) where origen <> 'a_mano'
      do update set fecha = excluded.fecha, concepto = excluded.concepto, importe = excluded.importe;
    end loop;
  end if;
  delete from public.movimientos m where m.origen = 'cuota' and m.origen_id = p_cuota
    and not (extract(year from m.fecha)::int = any (v_anios));
  perform set_config('jauria.cuentas_solas', '', true);
end
$$;

create or replace function private.cuenta_de_inscripciones(p_salida uuid)
returns void language plpgsql security definer set search_path to ''
as $$
declare
  v_s public.salidas;
  v_r record;
  v_anios int[] := '{}';
begin
  select * into v_s from public.salidas s where s.id = p_salida;
  -- Pasados 6 meses las inscripciones se borran solas: lo apuntado se queda como estaba.
  if v_s.id is not null and v_s.fecha < now() - interval '6 months' then
    return;
  end if;
  perform set_config('jauria.cuentas_solas', 'si', true);
  if v_s.id is null then
    delete from private.pagos_sin_cuenta where origen = 'inscripciones' and origen_id = p_salida;
  elsif coalesce(v_s.inscripcion_precio, 0) > 0 then
    for v_r in
      select x.anio, sum(x.n)::int as n, max(x.dia) as dia from (
        select extract(year from coalesce(i.pagada_en, now()) at time zone 'Europe/Madrid')::int as anio, 1 + i.acompanantes as n,
               (coalesce(i.pagada_en, now()) at time zone 'Europe/Madrid')::date as dia
        from public.inscripciones i where i.salida_id = p_salida and i.pagada
        union all
        select g.anio, g.personas, (coalesce(g.ultimo, now()) at time zone 'Europe/Madrid')::date
        from private.pagos_sin_cuenta g where g.origen = 'inscripciones' and g.origen_id = p_salida
      ) x group by x.anio having sum(x.n) > 0
    loop
      v_anios := v_anios || v_r.anio;
      insert into public.movimientos (club_id, tipo, fecha, concepto, categoria, importe, origen, origen_id, anotado_por)
      values (v_s.club_id, 'ingreso', v_r.dia,
              'Inscripciones: ' || left(v_s.titulo, 80) || ' · ' || v_r.n || case when v_r.n = 1 then ' persona' else ' personas' end,
              'inscripciones', least(v_r.n * v_s.inscripcion_precio, 1000000), 'inscripciones', p_salida, null)
      on conflict (origen, origen_id, (extract(year from fecha))) where origen <> 'a_mano'
      do update set fecha = excluded.fecha, concepto = excluded.concepto, importe = excluded.importe;
    end loop;
  end if;
  delete from public.movimientos m where m.origen = 'inscripciones' and m.origen_id = p_salida
    and not (extract(year from m.fecha)::int = any (v_anios));
  perform set_config('jauria.cuentas_solas', '', true);
end
$$;
-- Lo que ya hay, repartido por su año.
select private.cuenta_de_cuota(c.id) from public.cuotas c;
select private.cuenta_de_inscripciones(s.id) from public.salidas s where s.inscripcion;

-- ---------------------------------------------------------------- 5. Planes
-- El plan que de verdad le toca: uno «gratis» con más de 15 personas (o que ya ha pagado) va con el de su tamaño. Antes,
-- desde mayo de 2027, se quedaba sin lo de pago de golpe, sin margen, sin aviso y sin ver cómo pagar.
create or replace function private.plan_que_toca(p_club uuid)
returns text language sql stable security definer set search_path to ''
as $$
  select case
    when su.plan <> 'gratis' then su.plan
    when g.n > 15 or su.pagado_hasta + 30 >= private.hoy() then
      case when g.n > 150 then 'medida' when g.n > 50 then 'grande' when c.tipo = 'grupo' then 'grupo' else 'club' end
    else 'gratis' end
  from public.suscripciones su
  join public.clubes c on c.id = su.club_id
  cross join lateral (select case when su.plan = 'gratis'
                                  then (select count(*) from public.miembros m where m.club_id = su.club_id and m.activo) end as n) g
  where su.club_id = p_club
$$;
revoke all on function private.plan_que_toca(uuid) from public;

CREATE OR REPLACE FUNCTION private.estado_del_plan(p_club uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with s as (
    select private.plan_que_toca(p_club) as plan, su.importe_anual, private.vencimiento(p_club) as vence
    from public.suscripciones su where su.club_id = p_club
  )
  select case
    when private.hoy() < date '2027-05-01' then 'anio_gratis'
    when not exists (select 1 from s) or (select plan from s) = 'gratis' then 'gratis'
    when (select importe_anual from s) = 0 then 'al_dia'
    when (select vence from s) >= private.hoy() + 30 then 'al_dia'
    when (select vence from s) >= private.hoy() then 'por_vencer'
    when (select vence from s) + 30 >= private.hoy() then 'en_margen'
    else 'cortado'
  end
$function$;

CREATE OR REPLACE FUNCTION public.planes_para_recordar()
 RETURNS TABLE(club_id uuid, estado text, vence date, importe_anual numeric, plan text, fundador boolean, descuento numeric, en_prueba boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select su.club_id, private.estado_del_plan(su.club_id), private.vencimiento(su.club_id),
         su.importe_anual, private.plan_que_toca(su.club_id), su.fundador, su.descuento_padrino, su.pagado_hasta is null and su.prueba_hasta is not null
  from public.suscripciones su
  join public.clubes c on c.id = su.club_id and c.activo
  where private.plan_que_toca(su.club_id) <> 'gratis' and coalesce(su.importe_anual, 1) > 0
    and private.vencimiento(su.club_id) between private.hoy() - 40 and private.hoy() + 31
$function$;

-- Borrar un pago apuntado por error lo deja todo como estaba: el descuento gastado, el del padrino y la fecha.
create or replace function public.admin_borrar_pago(p_pago uuid)
returns void language plpgsql security definer set search_path to ''
as $$
declare
  v_yo uuid := private.exigir_admin();
  v_p public.pagos;
  v_s public.suscripciones;
  v_antes date;
begin
  select * into v_p from public.pagos where id = p_pago;
  if v_p.id is null then
    return;
  end if;
  select * into v_s from public.suscripciones where club_id = v_p.club_id for update;
  if not v_p.donativo and exists (select 1 from public.pagos x where x.club_id = v_p.club_id and not x.donativo and x.cubre_hasta > v_p.cubre_hasta) then
    raise exception 'Hay un pago posterior que cuenta desde este: borra antes el último.' using hint = 'JAU138';
  end if;
  delete from public.pagos where id = p_pago;
  if not v_p.donativo then
    -- Con otro pago detrás, hasta donde cubra. Sin ninguno, hasta el día puesto a mano que hubiera antes (si lo había).
    v_antes := (v_p.cubre_hasta - interval '1 year')::date;
    if v_antes = v_p.pagado_el or v_antes <= greatest(date '2027-04-30', v_s.prueba_hasta) or v_p.cubre_hasta = date '2028-05-31' then
      v_antes := null;
    end if;
    update public.suscripciones
       set pagado_hasta = case when v_s.pagado_hasta is distinct from v_p.cubre_hasta then v_s.pagado_hasta
                               else coalesce((select max(x.cubre_hasta) from public.pagos x where x.club_id = v_p.club_id and not x.donativo), v_antes) end,
           descuento_padrino = case when v_p.descuento_padrino is null then descuento_padrino
                                    else greatest(coalesce(descuento_padrino, 0), v_p.descuento_padrino) end,
           cambiada_en = now()
     where club_id = v_p.club_id;
    -- Si era su primer pago, el descuento que le dio a quien lo trajo también se deshace (si no lo ha gastado ya).
    if v_p.importe > 0 and v_s.padrino_id is not null
       and not exists (select 1 from public.pagos x where x.club_id = v_p.club_id and x.importe > 0 and not x.donativo) then
      update public.suscripciones pa set descuento_padrino = (
          select max(f.importe) from public.suscripciones h
          cross join lateral (select x.importe, x.creado_en from public.pagos x where x.club_id = h.club_id and x.importe > 0 and not x.donativo
                              order by x.creado_en limit 1) f
          where h.padrino_id = pa.club_id and not private.misma_gente(h.club_id, pa.club_id)
            and f.creado_en > coalesce((select max(y.creado_en) from public.pagos y where y.club_id = pa.club_id and not y.donativo), '-infinity')),
          cambiada_en = now()
       where pa.club_id = v_s.padrino_id and pa.descuento_padrino = v_p.importe;
    end if;
  end if;
  perform private.anotar(v_yo, 'pago borrado', jsonb_build_object('club', v_p.club_id, 'pago', p_pago, 'importe', v_p.importe));
end
$$;

-- El mismo pago dos veces seguidas es un doble toque, no dos años.
CREATE OR REPLACE FUNCTION public.admin_apuntar_pago(p_club uuid, p_importe numeric, p_metodo text, p_pagado_el date, p_nota text DEFAULT NULL::text, p_donativo boolean DEFAULT false)
 RETURNS date
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_yo uuid := private.exigir_admin();
  v_s public.suscripciones;
  v_base date;
  v_hasta date;
  v_primero boolean;
begin
  if p_importe is null or p_importe < 0 or p_importe > 100000
     or p_metodo is null or p_metodo not in ('bizum', 'revolut', 'transferencia', 'otro')
     or p_pagado_el is null or p_pagado_el < date '2026-01-01' or p_pagado_el > private.hoy() + 1
     or length(p_nota) > 300 then
    raise exception 'El pago no es válido: importe de 0 a 100.000 €, cómo se pagó y el día (no futuro).' using hint = 'JAU138';
  end if;
  select * into v_s from public.suscripciones where club_id = p_club for update;
  if not found then
    raise exception 'Ese club no tiene plan.' using hint = 'JAU138';
  end if;
  if exists (select 1 from public.pagos x where x.club_id = p_club and x.importe = p_importe and x.metodo = p_metodo
               and x.pagado_el = p_pagado_el and x.donativo = p_donativo and x.creado_en > now() - interval '2 minutes') then
    raise exception 'Ese pago ya está apuntado: lo tienes en la lista.' using hint = 'JAU138';
  end if;
  -- Se alarga desde el vencimiento (o el fin del mes de prueba); si ya estaba cortado, desde el día del pago.
  v_base := private.vencimiento(p_club);
  if v_base + 30 < p_pagado_el then
    v_base := p_pagado_el;
  end if;
  if p_donativo then
    insert into public.pagos (club_id, importe, metodo, pagado_el, cubre_hasta, nota, apuntado_por, donativo)
    values (p_club, p_importe, p_metodo, p_pagado_el, private.vencimiento(p_club), nullif(btrim(p_nota), ''), v_yo, true);
    update public.suscripciones set pago_avisado_en = null, pago_avisado_por = null, pago_avisado_metodo = null where club_id = p_club;
    perform private.anotar(v_yo, 'donativo apuntado', jsonb_build_object('club', p_club, 'importe', p_importe, 'metodo', p_metodo));
    return private.vencimiento(p_club);
  end if;
  v_primero := not exists (select 1 from public.pagos where club_id = p_club and importe > 0 and not donativo);
  v_hasta := (v_base + interval '1 year')::date;
  -- Pago adelantado: el primer pago hecho antes del 1 de mayo de 2027 cubre 13 meses, hasta el 31 de mayo de 2028.
  if v_primero and p_importe > 0 and p_pagado_el < date '2027-05-01' and v_base = date '2027-04-30' then
    v_hasta := date '2028-05-31';
  end if;

  insert into public.pagos (club_id, importe, metodo, pagado_el, cubre_hasta, descuento_padrino, nota, apuntado_por)
  values (p_club, p_importe, p_metodo, p_pagado_el, v_hasta, v_s.descuento_padrino, nullif(btrim(p_nota), ''), v_yo);

  update public.suscripciones
     set pagado_hasta = v_hasta, descuento_padrino = null,
         pago_avisado_en = null, pago_avisado_por = null, pago_avisado_metodo = null, cambiada_en = now()
   where club_id = p_club;

  if v_primero and p_importe > 0 and v_s.padrino_id is not null and v_s.padrino_id <> p_club
     and not private.misma_gente(p_club, v_s.padrino_id) then
    update public.suscripciones
       set descuento_padrino = greatest(coalesce(descuento_padrino, 0), p_importe), cambiada_en = now()
     where club_id = v_s.padrino_id;
  end if;

  perform private.anotar(v_yo, 'pago apuntado', jsonb_build_object('club', p_club, 'importe', p_importe, 'metodo', p_metodo,
    'pagado_el', p_pagado_el, 'cubre_hasta', v_hasta));
  return v_hasta;
end
$function$;

-- ---------------------------------------------------------------- 6. Alta, Ranking y limpieza
-- Quien creó su club, no terminó la cuenta y vuelve al correo pasadas dos semanas: la invitación se renueva y entra.
-- Solo si en el club no ha entrado nadie; con gente dentro, el botón de ese correo no da ninguna invitación.
CREATE OR REPLACE FUNCTION public.confirmar_alta(p_clave text, p_direccion text)
 RETURNS TABLE(estado text, club_id uuid, token text, direccion text, peticion_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_p public.peticiones_alta;
  v_alta record;
begin
  select * into v_p from public.peticiones_alta p where p.clave = p_clave for update;
  if v_p.id is null or v_p.estado = 'descartada'
     or exists (select 1 from private.vetados v where v.email = lower(btrim(v_p.contacto_email))) then
    raise exception 'Este enlace ya no vale. Si quieres crear tu club o grupo, vuelve a pedirlo.' using hint = 'JAU141';
  end if;

  if v_p.estado = 'hecha' then
    if not exists (select 1 from public.miembros m where m.club_id = v_p.club_id) then
      update public.invitaciones i set caduca_en = now() + interval '14 days'
       where i.id = (select i2.id from public.invitaciones i2
                     where i2.club_id = v_p.club_id and i2.rol = 'presidente' and i2.estado = 'pendiente'
                       and lower(i2.email) = lower(btrim(v_p.contacto_email))
                     order by i2.caduca_en desc limit 1)
         and i.caduca_en <= now();
    end if;
    return query
      select 'ya'::text, c.id, i.token, c.slug, v_p.id
      from public.clubes c
      left join public.invitaciones i
        on i.club_id = c.id and i.rol = 'presidente' and i.estado = 'pendiente' and i.caduca_en > now()
       and lower(i.email) = lower(btrim(v_p.contacto_email))
       and not exists (select 1 from public.miembros m where m.club_id = c.id)
      where c.id = v_p.club_id and c.activo
      limit 1;
    if not found then
      raise exception 'Este enlace ya no vale. Si quieres crear tu club o grupo, vuelve a pedirlo.' using hint = 'JAU141';
    end if;
    return;
  end if;

  if v_p.creada_en < now() - interval '48 hours' then
    raise exception 'Este enlace ha caducado. Vuelve a pedir tu club o grupo: es un minuto.' using hint = 'JAU141';
  end if;

  if v_p.confirmada_en is null then
    update public.peticiones_alta set confirmada_en = now() where id = v_p.id;
  end if;
  if private.nombre_feo(v_p.nombre_club) or private.nombre_feo(v_p.contacto_nombre) then
    return query select 'revisar'::text, null::uuid, null::text, null::text, v_p.id;
    return;
  end if;

  select * into v_alta from public.alta_desde_peticion(v_p.id, p_direccion);
  return query select 'creado'::text, v_alta.club_id, v_alta.token, v_alta.direccion, v_p.id;
end
$function$;

-- Los km se redondean salida a salida, como en el historial: el total del Ranking no cuadraba con la suma.
CREATE OR REPLACE FUNCTION public.manada(p_club uuid, p_anio integer DEFAULT NULL::integer)
 RETURNS TABLE(usuario_id uuid, nombre text, mote text, foto_ruta text, moto_tipo tipo_moto, puntos integer, rutas integer, km integer, organizadas integer, fotos integer, motos_del_dia integer, madrugadas integer, meses text[], km_puntos integer, organizar_puntos integer, retos integer, puntuales integer, traidos integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
begin
  return query
  with aj as (
    select (p.puntos->>'salida')::int as salida, (p.puntos->>'km_tope')::int as km_tope, (p.puntos->>'organizar')::int as organizar,
           (p.puntos->>'por_asistente')::int as por_asistente, (p.puntos->>'tope_asistentes')::int as tope_asistentes,
           (p.puntos->>'foto')::int as foto, (p.puntos->>'fotos_por_salida')::int as fotos_por_salida,
           (p.puntos->>'moto_del_dia')::int as moto_del_dia, (p.puntos->>'reto')::int as reto,
           (p.puntos->>'puntual')::int as puntual, (p.puntos->>'traer')::int as traer,
           coalesce((p.puntos->>'tope_dia_libre')::int, 200) as tope_dia_libre
    from public.ajustes_manada p where p.id = 1
  ),
  celebradas as (
    select s.id, s.fecha, coalesce(s.ruta_km, 0) as km, s.creado_por, s.oficial, s.con_organizador,
           (s.fecha at time zone 'Europe/Madrid')::date as dia
    from public.salidas s
    where s.club_id = p_club and s.estado = 'programada' and s.fecha < now() and private.salida_cuenta(s.id)
      and (p_anio is null or extract(year from s.fecha at time zone 'Europe/Madrid') = p_anio)
  ),
  -- Quien fue a cada salida. Como mucho una salida que cuenta por persona y día (la oficial, si hay varias).
  fueron as (
    select x.usuario_id, x.salida_id, x.fecha, x.km, x.oficial from (
      select a.usuario_id, c.id as salida_id, c.fecha, c.km, c.oficial,
             row_number() over (partition by a.usuario_id, (c.fecha at time zone 'Europe/Madrid')::date order by c.oficial desc, c.fecha, c.id) as n
      from public.asistencias a join celebradas c on c.id = a.salida_id
      where a.fue is not false
    ) x where x.n = 1
  ),
  asistencia as (
    select f.usuario_id, count(*)::int as rutas, floor(sum(case when f.oficial then f.km else 0 end))::int as km,
           sum(case when f.oficial then floor(least(f.km, (select aj.km_tope from aj))) else 0 end)::int as km_puntos,
           (count(*) filter (where extract(hour from f.fecha at time zone 'Europe/Madrid') < 9))::int as madrugadas,
           array_agg(distinct to_char(f.fecha at time zone 'Europe/Madrid', 'YYYY-MM')) as meses
    from fueron f group by f.usuario_id
  ),
  -- Cuántos fueron a cada salida, contado una vez (antes eran dos subconsultas por salida).
  por_salida as (
    select f.salida_id, count(*) as van, bool_or(f.usuario_id = c.creado_por) as fue_quien_organiza
    from fueron f join celebradas c on c.id = f.salida_id
    group by f.salida_id
  ),
  organizo as (
    select c.creado_por as usuario_id, count(*)::int as n,
           sum((select aj.organizar from aj) + least((select aj.por_asistente from aj) * (ps.van - case when ps.fue_quien_organiza then 1 else 0 end), (select aj.tope_asistentes from aj)))::int as puntos
    from celebradas c join por_salida ps on ps.salida_id = c.id
    where c.creado_por is not null and ps.van >= 2
    group by c.creado_por
  ),
  fotos as (
    select x.autor_id as usuario_id, sum(least(x.n, (select aj.fotos_por_salida from aj)))::int as n
    from (select g.autor_id, g.salida_id, count(*) as n
          from public.salida_fotos g join celebradas c on c.id = g.salida_id
          join public.asistencias a on a.salida_id = g.salida_id and a.usuario_id = g.autor_id and a.fue is not false
          group by g.autor_id, g.salida_id) x
    group by x.autor_id
  ),
  -- Moto del día: solo votos de quien fue a quien fue; gana con 2 votos o más y sin empate.
  recuento as (
    select v.salida_id, v.elegido_id, count(*) as n
    from public.votos_moto_del_dia v join celebradas c on c.id = v.salida_id
    where exists (select 1 from public.asistencias a where a.salida_id = v.salida_id and a.usuario_id = v.votante_id and a.fue is not false)
      and exists (select 1 from public.asistencias a where a.salida_id = v.salida_id and a.usuario_id = v.elegido_id and a.fue is not false)
    group by v.salida_id, v.elegido_id
  ),
  ganadoras as (
    select r.salida_id, r.elegido_id from recuento r
    where r.n >= 2
      and r.n > coalesce((select max(r2.n) from recuento r2 where r2.salida_id = r.salida_id and r2.elegido_id <> r.elegido_id), 0)
  ),
  motos as (
    select g.elegido_id as usuario_id, count(*)::int as n from ganadoras g group by g.elegido_id
  ),
  retos as (
    select p.usuario_id, (count(*) filter (where p.n >= p.meta))::int as n
    from private.progreso_retos(p_club) p
    where p_anio is null or split_part(p.mes, '-', 1)::int = p_anio
    group by p.usuario_id
  ),
  puntuales as (
    select l.usuario_id, count(*)::int as n
    from public.llegadas l join celebradas c on c.id = l.salida_id
    join public.asistencias a on a.salida_id = l.salida_id and a.usuario_id = l.usuario_id and a.fue is not false
    where l.llegado_en <= c.fecha
    group by l.usuario_id
  ),
  -- Lo ganado en salidas que se confirman solas (sin quien organiza), por persona y día: ir, km, organizar, fotos,
  -- moto del día y llegar puntual. Lo que pase del tope diario no cuenta (`exceso`). Mismas reglas que `puntos_de`.
  libres as (
    select f.usuario_id, c.dia, (select aj.salida from aj) + case when c.oficial then floor(least(c.km, (select aj.km_tope from aj))) else 0 end as p
    from fueron f join celebradas c on c.id = f.salida_id where not c.con_organizador
    union all
    select c.creado_por, c.dia,
           (select aj.organizar from aj) + least((select aj.por_asistente from aj) * (ps.van - case when ps.fue_quien_organiza then 1 else 0 end), (select aj.tope_asistentes from aj))
    from celebradas c join por_salida ps on ps.salida_id = c.id
    where not c.con_organizador and c.creado_por is not null and ps.van >= 2
    union all
    select g.autor_id, c.dia, least(count(*), (select aj.fotos_por_salida from aj)) * (select aj.foto from aj)
    from public.salida_fotos g join celebradas c on c.id = g.salida_id
    join public.asistencias a on a.salida_id = g.salida_id and a.usuario_id = g.autor_id and a.fue is not false
    where not c.con_organizador
    group by g.autor_id, c.id, c.dia
    union all
    select g.elegido_id, c.dia, (select aj.moto_del_dia from aj)
    from ganadoras g join celebradas c on c.id = g.salida_id where not c.con_organizador
    union all
    select l.usuario_id, c.dia, (select aj.puntual from aj)
    from public.llegadas l join celebradas c on c.id = l.salida_id
    join public.asistencias a on a.salida_id = l.salida_id and a.usuario_id = l.usuario_id and a.fue is not false
    where not c.con_organizador and l.llegado_en <= c.fecha
  ),
  exceso as (
    select x.usuario_id, sum(greatest(0, x.p - (select aj.tope_dia_libre from aj)))::int as n
    from (select l.usuario_id, l.dia, sum(l.p) as p from libres l group by l.usuario_id, l.dia) x
    group by x.usuario_id
  ),
  -- Los fichajes cuentan en la clasificación de siempre; en la de una temporada, no (no tienen fecha propia).
  traidos as (
    select t.usuario_id, t.n from private.traidos(p_club) t where p_anio is null
  ),
  -- Puntos puestos a mano por la administración (solo usuarios del laboratorio).
  extra as (
    select e.usuario_id, sum(e.puntos)::int as n from public.puntos_extra e
    where e.club_id = p_club and (p_anio is null or extract(year from e.creado_en at time zone 'Europe/Madrid') = p_anio)
    group by e.usuario_id
  )
  select p.id, p.nombre, p.mote, p.foto_ruta, p.moto_tipo,
         (coalesce(a.rutas, 0) * aj.salida + coalesce(a.km_puntos, 0) + coalesce(o.puntos, 0) + coalesce(f.n, 0) * aj.foto
          + coalesce(mo.n, 0) * aj.moto_del_dia + coalesce(r.n, 0) * aj.reto + coalesce(pu.n, 0) * aj.puntual + coalesce(tr.n, 0) * aj.traer + coalesce(ex.n, 0) - coalesce(xs.n, 0))::int,
         coalesce(a.rutas, 0), coalesce(a.km, 0), coalesce(o.n, 0), coalesce(f.n, 0), coalesce(mo.n, 0), coalesce(a.madrugadas, 0),
         coalesce(a.meses, '{}'), coalesce(a.km_puntos, 0), coalesce(o.puntos, 0), coalesce(r.n, 0), coalesce(pu.n, 0), coalesce(tr.n, 0)
  from public.miembros m
  cross join aj
  join public.perfiles p on p.id = m.usuario_id
  left join asistencia a on a.usuario_id = m.usuario_id
  left join organizo o on o.usuario_id = m.usuario_id
  left join fotos f on f.usuario_id = m.usuario_id
  left join motos mo on mo.usuario_id = m.usuario_id
  left join retos r on r.usuario_id = m.usuario_id
  left join puntuales pu on pu.usuario_id = m.usuario_id
  left join traidos tr on tr.usuario_id = m.usuario_id
  left join extra ex on ex.usuario_id = m.usuario_id
  left join exceso xs on xs.usuario_id = m.usuario_id
  where m.club_id = p_club and m.activo and private.puede('privado.ver', p_club)
  order by 6 desc, coalesce(p.mote, p.nombre);
end
$function$;

-- El apunte de cada tarea programada no lo borraba nadie (8.000 en un mes, y subiendo).
select cron.schedule('jauria-borrar-registro-de-tareas', '20 4 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '14 days'$$);

-- ---------- «La app sigue mandando tu ubicación»: solo si de verdad ha llegado algo hace poco ----------
-- Con mirar si había pase bastaba con haberlo pedido: si el permiso se negaba o Android cerraba la app, la pantalla
-- seguía diciendo que se compartía. Ahora: algo recibido en los últimos 3 minutos, o el pase recién pedido.
create or replace function public.tengo_pase_de_ubicacion(p_salida uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from private.pases_de_ubicacion p
                  where p.salida_id = p_salida and p.usuario_id = (select auth.uid()) and p.caduca_en > now()
                    and p.para = 'ubicacion'
                    and (p.ultimo_en > now() - interval '3 minutes' or p.creado_en > now() - interval '1 minute'))
$$;
create or replace function public.tengo_pase_de_radio(p_salida uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from private.pases_de_ubicacion p
                  where p.salida_id = p_salida and p.usuario_id = (select auth.uid()) and p.caduca_en > now()
                    and p.para = 'radio'
                    and (p.ultimo_en > now() - interval '3 minutes' or p.creado_en > now() - interval '1 minute'))
$$;
