-- Jauría · el simpatizante se inscribe en las salidas abiertas con inscripción (auditoría por roles del 28/11/2026).
-- Antes, dentro de la app se le decía «no puedes inscribirte: díselo a la junta», aunque cualquiera de fuera sí podía
-- desde la web pública. Ahora se inscribe con su cuenta, solo en salidas abiertas (como la gente de fuera), y la
-- inscripción queda a su nombre: la ve, la puede quitar y no repite. No queda apuntado a la salida (no se apunta desde
-- la app). Copia de `inscribirse` de la migración 46 con ese único cambio (`v_miembro`). Errores nuevos: ninguno.

create or replace function public.inscribirse(
  p_salida uuid, p_nombre text, p_telefono text, p_email text, p_moto text, p_club_de_origen text,
  p_talla text, p_comida boolean, p_acompanantes int, p_nota text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_s public.salidas;
  v_yo uuid := (select auth.uid());
  v_socio boolean;
  v_miembro boolean;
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
  -- Quien es del club sin ver lo privado (el simpatizante) se inscribe con su cuenta, como la gente de fuera: solo en
  -- salidas abiertas, pero queda a su nombre (así ve que está inscrito y no hace falta que deje teléfono ni email).
  v_miembro := v_socio or (v_yo is not null and exists (select 1 from public.miembros m
                                                        where m.club_id = v_s.club_id and m.usuario_id = v_yo and m.activo));
  -- La gente de fuera (y el simpatizante) solo en salidas abiertas.
  if not v_socio and not v_s.abierta then
    raise exception 'La inscripción de esta salida no está abierta.' using hint = 'JAU110';
  end if;
  if length(v_nombre) < 2 or length(v_nombre) > 100 or v_acomp not between 0 and 3
     or (p_talla is not null and p_talla not in ('XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'))
     or (v_s.inscripcion_talla and p_talla is null)
     or (not v_miembro and v_telefono is null and v_email is null) then
    raise exception 'Faltan datos de la inscripción: nombre, un teléfono o un email y, si se pide, la talla.' using hint = 'JAU113';
  end if;
  if v_miembro and exists (select 1 from public.inscripciones i where i.salida_id = p_salida and i.usuario_id = v_yo) then
    raise exception 'Ya estás inscrito en esta salida.' using hint = 'JAU112';
  end if;
  if v_email is not null and exists (select 1 from public.inscripciones i where i.salida_id = p_salida and lower(i.email) = v_email) then
    raise exception 'Ya hay una inscripción con ese email en esta salida.' using hint = 'JAU112';
  end if;
  -- Freno a quien rellena el formulario sin parar: 20 inscripciones de fuera por salida cada 10 minutos.
  if not v_miembro and (select count(*) from public.inscripciones i where i.salida_id = p_salida and i.usuario_id is null
                      and i.creada_en > now() - interval '10 minutes') >= 20 then
    raise exception 'Demasiadas inscripciones seguidas. Espera unos minutos y vuelve a intentarlo.' using hint = 'JAU114';
  end if;
  select coalesce(sum(1 + i.acompanantes), 0) into v_ocupadas from public.inscripciones i where i.salida_id = p_salida;
  if v_s.inscripcion_plazas is not null and v_ocupadas + 1 + v_acomp > v_s.inscripcion_plazas then
    raise exception 'No quedan plazas en la inscripción.' using hint = 'JAU111';
  end if;

  insert into public.inscripciones (salida_id, club_id, usuario_id, nombre, telefono, email, moto, club_de_origen, talla, comida, acompanantes, nota)
  values (p_salida, v_s.club_id, case when v_miembro then v_yo end, v_nombre, left(v_telefono, 30), v_email,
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
