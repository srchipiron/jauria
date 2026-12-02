-- La plantilla del taller (migración 95; pedido por el dueño el 2/12/2026: «un agente de contrataciones y despidos para agentes: si
-- alguien trabaja poco o no trabaja, despídelo y se borra de la app; si necesitamos a alguien, que lo proponga, se le
-- contrata y se le mete en el taller»). Los agentes dejan de ser una lista fija: cada uno tiene su nombre, su color y
-- lo que hace, y se contrata o se despide como sistema con `taller_contratar` y `taller_despedir`. Quien está despedido
-- no sale en el taller y no puede apuntar nada; su historial se queda.

alter table public.taller_agentes drop constraint taller_agentes_id_check;
alter table public.taller_agentes
  add constraint taller_agentes_id_valido check (id ~ '^[a-z][a-z0-9_]{1,29}$'),
  add column nombre text check (char_length(nombre) <= 60),
  add column apodo text check (char_length(apodo) <= 40),
  add column color text check (color ~ '^#[0-9a-fA-F]{6}$'),
  add column que text check (char_length(que) <= 300),
  add column activo boolean not null default true,
  add column alta_en timestamptz not null default now(),
  add column baja_en timestamptz,
  add column baja_motivo text check (char_length(baja_motivo) <= 300);

-- Los de siempre, con su ficha.
update public.taller_agentes set apodo = 'Juanjo Juntalotodo', nombre = 'El jefe de taller', color = '#ff7a1a',
  que = 'Habla con el dueño, junta lo de los demás y lo publica en pruebas.', alta_en = '2026-12-02 09:00+01' where id = 'jefe';
update public.taller_agentes set apodo = 'Vicenta Vigila', nombre = 'La supervisora', color = '#ff5c7a',
  que = 'Cada mañana repasa lo que ha hecho toda la oficina y corrige lo que falla.', alta_en = '2026-12-02 09:01+01' where id = 'supervisor';
update public.taller_agentes set apodo = 'Nico Desvelao', nombre = 'El auditor de noche', color = '#5aa9ff',
  que = 'De lunes a sábado de madrugada: prueba un trozo de la app, arregla y mejora.', alta_en = '2026-12-02 09:02+01' where id = 'nocturno';
update public.taller_agentes set apodo = 'Toñi Arreglatodo', nombre = 'El turno de día', color = '#3fd0d4',
  que = 'Cada 3 horas de día: caza errores y hace mejoras pequeñas.', alta_en = '2026-12-02 09:03+01' where id = 'dia';
update public.taller_agentes set apodo = 'Dominga Repasa', nombre = 'El auditor del domingo', color = '#b48cff',
  que = 'Los domingos: una semana de club entera y el resumen.', alta_en = '2026-12-02 09:04+01' where id = 'domingo';
update public.taller_agentes set apodo = 'Esther Estadísticas', nombre = 'La analista de métricas', color = '#6fd49a',
  que = 'Cada mañana mira cómo se usa la app y propone un arreglo.', alta_en = '2026-12-02 09:05+01' where id = 'metricas';
update public.taller_agentes set apodo = 'La cuadrilla', nombre = 'Los especialistas', color = '#e8c25a',
  que = 'Cada uno lleva un apartado de Jauría; Juanjo los llama cuando hace falta.', alta_en = '2026-12-02 09:06+01' where id = 'ayudantes';
-- La nueva: la de contrataciones y despidos.
insert into public.taller_agentes (id, apodo, nombre, color, que, estado, ahora) values
  ('personal', 'Consuelo Contrata', 'La de contrataciones', '#e86ad8',
   'Cada lunes mira quién trabaja y quién no: despide a quien no hace nada y propone y contrata a quien haga falta.',
   'esperando', 'Recién contratada: empieza el lunes.'),
  -- Y el que intenta romperlo todo (pedido por el dueño el mismo día): cada noche, con cada papel, trampas y abusos.
  ('rompedor', 'Toni Trampas', 'El que intenta romperlo todo', '#9b5de5',
   'Cada noche entra con cada papel en el club y el grupo de prueba e intenta romper la app: trampas de puntos, permisos, datos raros. Informa a Juanjo.',
   'esperando', 'Recién contratado: empieza esta noche a la 1:47.');

-- Solo apunta quien está en plantilla.
create or replace function public.taller_apuntar(
  p_agente text,
  p_estado text default null,
  p_ahora text default null,
  p_ultimo text default null,
  p_enlace text default null,
  p_registro text default null,
  p_version text default null,
  p_pizarra text default null,
  p_resultado text default null
) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.taller_agentes set
    estado = coalesce(p_estado, estado),
    ahora = coalesce(p_ahora, ahora),
    ultimo = coalesce(p_ultimo, ultimo),
    enlace = coalesce(p_enlace, enlace),
    actualizado = now()
  where id = p_agente and activo;
  if not found then
    raise exception 'Ese agente no está en el taller.' using hint = 'JAU098';
  end if;
  if p_registro is not null then
    insert into public.taller_registro (agente, texto, resultado) values (p_agente, p_registro, p_resultado);
    delete from public.taller_registro where id in (
      select id from public.taller_registro order by cuando desc, id desc offset 300);
  end if;
  if p_version is not null or p_pizarra is not null then
    update public.taller_pizarra set version = coalesce(p_version, version), texto = coalesce(p_pizarra, texto), actualizado = now();
  end if;
end
$$;
revoke all on function public.taller_apuntar(text, text, text, text, text, text, text, text, text) from public, anon, authenticated;

-- Contratar (o volver a contratar) a un agente. Caben 9 en el taller (una mesa cada uno).
create function public.taller_contratar(p_id text, p_apodo text, p_nombre text, p_color text, p_que text, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_apodo is null or p_nombre is null or p_que is null or p_motivo is null or char_length(p_motivo) < 5 then
    raise exception 'Para contratar hace falta nombre, puesto, qué hará y por qué.' using hint = 'JAU099';
  end if;
  if (select count(*) from public.taller_agentes where activo and id <> p_id) >= 9 then
    raise exception 'El taller está lleno: hay 9 mesas. Antes hay que despedir a alguien.' using hint = 'JAU099';
  end if;
  insert into public.taller_agentes (id, apodo, nombre, color, que, estado, ahora, activo, alta_en)
  values (p_id, p_apodo, p_nombre, coalesce(p_color, '#c8b8a6'), p_que, 'esperando', 'Recién contratado.', true, now())
  on conflict (id) do update set apodo = excluded.apodo, nombre = excluded.nombre, color = excluded.color, que = excluded.que,
    estado = 'esperando', ahora = 'Vuelve al taller.', activo = true, alta_en = now(), baja_en = null, baja_motivo = null, actualizado = now();
  insert into public.taller_registro (agente, texto) values (p_id, 'Contratado: ' || p_motivo);
end
$$;
revoke all on function public.taller_contratar(text, text, text, text, text, text) from public, anon, authenticated;

-- Despedir: deja de salir en el taller y no puede apuntar nada. El jefe de taller y la de contrataciones no se despiden.
create function public.taller_despedir(p_id text, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_id in ('jefe', 'personal') then
    raise exception 'Al jefe de taller y a la de contrataciones no se les despide desde aquí.' using hint = 'JAU099';
  end if;
  if p_motivo is null or char_length(p_motivo) < 5 then
    raise exception 'Para despedir hace falta decir por qué.' using hint = 'JAU099';
  end if;
  update public.taller_agentes set activo = false, estado = 'durmiendo', baja_en = now(), baja_motivo = p_motivo, actualizado = now()
  where id = p_id and activo;
  if not found then
    raise exception 'Ese agente no está en el taller.' using hint = 'JAU098';
  end if;
  insert into public.taller_registro (agente, texto, resultado) values (p_id, 'Despedido: ' || p_motivo, 'mal');
end
$$;
revoke all on function public.taller_despedir(text, text) from public, anon, authenticated;

-- La pantalla de la administración: en plantilla por orden de llegada, y los despedidos aparte.
create or replace function public.admin_taller() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return jsonb_build_object(
    'agentes', (select coalesce(jsonb_agg(to_jsonb(a) order by a.alta_en, a.id), '[]') from public.taller_agentes a where a.activo),
    'despedidos', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'apodo', a.apodo, 'baja_en', a.baja_en, 'baja_motivo', a.baja_motivo) order by a.baja_en desc), '[]')
                   from public.taller_agentes a where not a.activo),
    'pizarra', (select to_jsonb(p) - 'id' from public.taller_pizarra p),
    'registro', (select coalesce(jsonb_agg(to_jsonb(r) - 'id' order by r.cuando desc), '[]')
                 from (select * from public.taller_registro order by cuando desc, id desc limit 40) r)
  );
end
$$;
revoke all on function public.admin_taller() from public, anon;
grant execute on function public.admin_taller() to authenticated;
