-- Migración 117: «Llévate tus datos». Cada persona descarga todo lo suyo de una vez (perfil, motos, Mi taller, clubes,
-- salidas, puntos, cuotas, votos, mensajes y fotos), para no quedarse sin nada si un día cierra la app (le pasó a la
-- gente de EatSleepRIDE en 2024) o para llevárselo a otro sitio (derecho a la portabilidad, art. 20 del RGPD).
--
-- `public.mis_datos()` lo junta en un JSON, solo de quien lo pide (`auth.uid()`): no recibe a quién, así que no se
-- puede pedir lo de otro. La app lo convierte en un ZIP con hojas para Excel y las fotos (`/perfil/mis-datos`).
-- De los demás solo salen nombres de club y de salida, nunca sus datos. Los puntos salen de `mis_puntos`, club a club.

create function public.mis_datos()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_puntos jsonb := '[]'::jsonb;
  v_club record;
begin
  if v_yo is null then
    raise exception 'Entra con tu cuenta para llevarte tus datos.' using hint = 'JAU124';
  end if;

  -- Los puntos, con la misma cuenta que ve cada uno en su ranking (club a club).
  for v_club in
    select m.club_id, c.nombre from public.miembros m join public.clubes c on c.id = m.club_id where m.usuario_id = v_yo
  loop
    v_puntos := v_puntos || coalesce((
      select jsonb_agg(jsonb_build_object('club', v_club.nombre, 'fecha', p.fecha, 'concepto', p.concepto, 'detalle', p.detalle, 'puntos', p.puntos)
                       order by p.fecha)
      from public.mis_puntos(v_club.club_id, 100000) p), '[]'::jsonb);
  end loop;

  return jsonb_build_object(
    'sacado_en', now(),
    'cuenta', (select jsonb_build_object('email', u.email, 'creada_en', u.created_at) from auth.users u where u.id = v_yo),
    'perfil', (select to_jsonb(p) - 'id' from public.perfiles p where p.id = v_yo),
    'datos_reservados', (select to_jsonb(r) - 'usuario_id' from public.perfiles_reservados r where r.usuario_id = v_yo),
    'motos', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'nombre', m.nombre, 'tipo', m.tipo, 'principal', m.principal, 'foto', m.foto_ruta,
                                          'matricula', mr.matricula, 'desde', m.creado_en) order by m.creado_en)
      from public.motos m left join public.motos_reservado mr on mr.moto_id = m.id
      where m.usuario_id = v_yo), '[]'::jsonb),
    'taller_apuntes', coalesce((
      select jsonb_agg(jsonb_build_object('moto', m.nombre, 'fecha', a.fecha, 'tipo', a.clase, 'que', a.que, 'km', a.km, 'taller', a.taller,
                                          'coste', a.coste, 'nota', a.nota) order by a.fecha, a.creado_en)
      from public.taller_apuntes a left join public.motos m on m.id = a.moto_id
      where a.usuario_id = v_yo), '[]'::jsonb),
    'taller_fechas', coalesce((
      select jsonb_agg(jsonb_build_object('moto', m.nombre, 'tipo', f.tipo, 'titulo', f.titulo, 'vence', f.vence, 'vence_km', f.vence_km,
                                          'cada_km', f.cada_km, 'telefono', f.telefono, 'nota', f.nota) order by f.vence nulls last)
      from public.taller_fechas f left join public.motos m on m.id = f.moto_id
      where f.usuario_id = v_yo), '[]'::jsonb),
    'clubes', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'tipo', c.tipo, 'rol', m.rol, 'cargo', m.cargo, 'activo', m.activo, 'desde', m.alta_en)
                       order by m.alta_en)
      from public.miembros m join public.clubes c on c.id = m.club_id
      where m.usuario_id = v_yo), '[]'::jsonb),
    'salidas', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'salida', s.titulo, 'fecha', s.fecha, 'km', s.ruta_km, 'oficial', s.oficial,
                                          'estado', s.estado, 'apuntado_en', a.apuntado_en, 'fue', a.fue,
                                          'llego_en', l.llegado_en, 'en_casa_en', v.vuelto_en) order by s.fecha)
      from public.asistencias a
      join public.salidas s on s.id = a.salida_id
      join public.clubes c on c.id = a.club_id
      left join public.llegadas l on l.salida_id = a.salida_id and l.usuario_id = v_yo
      left join public.vueltas v on v.salida_id = a.salida_id and v.usuario_id = v_yo
      where a.usuario_id = v_yo), '[]'::jsonb),
    'salidas_organizadas', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'salida', s.titulo, 'fecha', s.fecha, 'punto_de_encuentro', s.punto_encuentro,
                                          'km', s.ruta_km, 'ruta', s.ruta_nombre, 'estado', s.estado) order by s.fecha)
      from public.salidas s join public.clubes c on c.id = s.club_id
      where s.creado_por = v_yo), '[]'::jsonb),
    'puntos', v_puntos,
    'palmares', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'anio', p.anio, 'puesto', p.puesto, 'puntos', p.puntos) order by p.anio)
      from public.palmares p join public.clubes c on c.id = p.club_id
      where p.usuario_id = v_yo), '[]'::jsonb),
    'cuotas_pagadas', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'cuota', q.nombre, 'importe', q.importe, 'pagada_en', p.pagada_en) order by p.pagada_en)
      from public.cuota_pagos p join public.cuotas q on q.id = p.cuota_id join public.clubes c on c.id = p.club_id
      where p.usuario_id = v_yo), '[]'::jsonb),
    'inscripciones', coalesce((
      select jsonb_agg(jsonb_build_object('salida', s.titulo, 'fecha', s.fecha, 'talla', i.talla, 'comida', i.comida,
                                          'acompanantes', i.acompanantes, 'pagada', i.pagada, 'nota', i.nota) order by s.fecha)
      from public.inscripciones i join public.salidas s on s.id = i.salida_id
      where i.usuario_id = v_yo), '[]'::jsonb),
    'votos_en_encuestas', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'pregunta', e.pregunta, 'opcion', e.opciones[v.opcion], 'votado_en', v.votado_en)
                       order by v.votado_en)
      from public.encuesta_votos v join public.encuestas e on e.id = v.encuesta_id join public.clubes c on c.id = e.club_id
      where v.usuario_id = v_yo), '[]'::jsonb),
    'mensajes', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'canal', m.canal, 'fecha', m.creado_en, 'texto', m.texto,
                                          'mensaje_de_voz', m.audio_ruta is not null) order by m.creado_en)
      from public.chat_mensajes m join public.clubes c on c.id = m.club_id
      where m.autor_id = v_yo), '[]'::jsonb),
    'noticias_escritas', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'titulo', n.titulo, 'texto', n.cuerpo, 'publicada_en', n.publicada_en) order by n.publicada_en)
      from public.noticias n join public.clubes c on c.id = n.club_id
      where n.autor_id = v_yo), '[]'::jsonb),
    'fotos', coalesce((
      select jsonb_agg(f.ruta order by f.creada_en)
      from (select i.ruta, i.creada_en from public.imagenes i where i.creada_por = v_yo
            union
            select sf.ruta, sf.creada_en from public.salida_fotos sf where sf.autor_id = v_yo) f), '[]'::jsonb),
    'avisos', (select to_jsonb(a) - 'usuario_id' from public.preferencias_avisos a where a.usuario_id = v_yo),
    'correos', (select to_jsonb(c) - 'usuario_id' - 'token' from public.preferencias_correo c where c.usuario_id = v_yo)
  );
end
$$;
revoke execute on function public.mis_datos() from public, anon;
grant execute on function public.mis_datos() to authenticated;
