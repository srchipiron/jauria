-- «Llévate tus datos», completo. Faltaban cosas tuyas que se guardan con tu nombre: rutas guardadas, avisos de
-- problemas, reportes que mandaste, reacciones, normas aceptadas, a quién has bloqueado, «me interesa», listas de
-- espera, el libro de socios, tus solicitudes de entrada, votos, papeles en las salidas, correos que se te mandaron y el
-- uso de la app (el repaso de auditoría del 22/12/2026).
--
-- Lo que ya salía pasa tal cual a `private.mis_datos_de_antes`; la nueva le añade lo demás. Solo de quien lo pide
-- (`auth.uid()`). No lleva lo que otros han dicho de ti (reportes recibidos): enseñaría quién fue.

alter function public.mis_datos() rename to mis_datos_de_antes;
alter function public.mis_datos_de_antes() set schema private;
revoke execute on function private.mis_datos_de_antes() from public, anon, authenticated;

create function public.mis_datos()
returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.mis_datos_de_antes() || jsonb_build_object(
    'rutas_guardadas', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'ruta', s.titulo, 'km', s.ruta_km, 'guardada_en', g.guardada_en) order by g.guardada_en)
      from public.rutas_guardadas g join public.salidas s on s.id = g.salida_id join public.clubes c on c.id = s.club_id
      where g.usuario_id = (select auth.uid())), '[]'::jsonb),
    'me_interesa', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'salida', s.titulo, 'fecha', s.fecha, 'marcada_en', i.creado_en) order by i.creado_en)
      from public.salida_interesados i join public.salidas s on s.id = i.salida_id join public.clubes c on c.id = i.club_id
      where i.usuario_id = (select auth.uid())), '[]'::jsonb),
    'listas_de_espera', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'salida', s.titulo, 'fecha', s.fecha, 'desde', e.creado_en) order by e.creado_en)
      from public.salida_espera e join public.salidas s on s.id = e.salida_id join public.clubes c on c.id = e.club_id
      where e.usuario_id = (select auth.uid())), '[]'::jsonb),
    'papeles_en_salidas', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'salida', s.titulo, 'fecha', s.fecha, 'papel', p.papel) order by p.puesto_en)
      from public.salida_papeles p join public.salidas s on s.id = p.salida_id join public.clubes c on c.id = p.club_id
      where p.usuario_id = (select auth.uid())), '[]'::jsonb),
    'votos_moto_del_dia', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'salida', s.titulo, 'votaste_a', pe.nombre, 'votado_en', v.votado_en) order by v.votado_en)
      from public.votos_moto_del_dia v join public.salidas s on s.id = v.salida_id join public.clubes c on c.id = v.club_id
      left join public.perfiles pe on pe.id = v.elegido_id
      where v.votante_id = (select auth.uid())), '[]'::jsonb),
    'votos_en_peligros', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'tipo', p.tipo, 'sigue', v.sigue, 'votado_en', v.creado_en) order by v.creado_en)
      from public.peligro_votos v join public.peligros p on p.id = v.peligro_id join public.clubes c on c.id = v.club_id
      where v.usuario_id = (select auth.uid())), '[]'::jsonb),
    'reacciones', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'emoji', r.emoji, 'cuando', r.creado_en) order by r.creado_en)
      from public.chat_reacciones r join public.clubes c on c.id = r.club_id
      where r.usuario_id = (select auth.uid())), '[]'::jsonb),
    'normas_aceptadas', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'aceptadas_en', n.aceptadas_en) order by n.aceptadas_en)
      from public.normas_aceptadas n join public.clubes c on c.id = n.club_id
      where n.usuario_id = (select auth.uid())), '[]'::jsonb),
    'noticias_leidas', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'noticia', n.titulo, 'leida_en', l.leida_en) order by l.leida_en)
      from public.noticias_leidas l join public.noticias n on n.id = l.noticia_id join public.clubes c on c.id = l.club_id
      where l.usuario_id = (select auth.uid())), '[]'::jsonb),
    'libro_de_socios', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'numero', l.numero, 'nombre', l.nombre, 'rol', l.rol, 'alta', l.alta, 'baja', l.baja) order by l.alta)
      from public.libro_socios l join public.clubes c on c.id = l.club_id
      where l.usuario_id = (select auth.uid())), '[]'::jsonb),
    'llaves_de_la_sede', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'dada_en', k.dada_en) order by k.dada_en)
      from public.sede_llaves k join public.clubes c on c.id = k.club_id
      where k.usuario_id = (select auth.uid())), '[]'::jsonb),
    'solicitudes_de_entrada', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'nombre', s.nombre, 'email', s.email, 'telefono', s.telefono, 'moto', s.moto,
                                          'mensaje', s.mensaje, 'estado', s.estado, 'mandada_en', s.creado_en) order by s.creado_en)
      from public.solicitudes s join public.clubes c on c.id = s.club_id
      where s.usuario_id = (select auth.uid())), '[]'::jsonb),
    'problemas_avisados', coalesce((
      select jsonb_agg(jsonb_build_object('texto', i.texto, 'pagina', i.pagina, 'estado', i.estado, 'respuesta', i.respuesta,
                                          'enviado_en', i.creada_en, 'respondido_en', i.respondida_en) order by i.creada_en)
      from public.incidencias i
      where i.usuario_id = (select auth.uid())), '[]'::jsonb),
    'reportes_enviados', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'sobre', d.tipo, 'motivo', d.motivo, 'estado', d.estado, 'enviado_en', d.creada_en) order by d.creada_en)
      from public.denuncias d left join public.clubes c on c.id = d.club_id
      where d.denunciante = (select auth.uid())), '[]'::jsonb),
    'bloqueados', coalesce((
      select jsonb_agg(jsonb_build_object('nombre', p.nombre, 'desde', b.creado_en) order by b.creado_en)
      from public.bloqueos b join public.perfiles p on p.id = b.bloqueado_id
      where b.usuario_id = (select auth.uid())), '[]'::jsonb),
    'logros_destacados', coalesce((
      select jsonb_agg(jsonb_build_object('club', c.nombre, 'logros', l.claves, 'cambiado_en', l.cambiado_en))
      from public.logros_destacados l join public.clubes c on c.id = l.club_id
      where l.usuario_id = (select auth.uid())), '[]'::jsonb),
    'guias_vistas', coalesce((
      select jsonb_agg(jsonb_build_object('guia', g.guia, 'vista_en', g.vista_en) order by g.vista_en)
      from public.guias_vistas g
      where g.usuario_id = (select auth.uid())), '[]'::jsonb),
    'ubicacion_compartida', coalesce((
      select jsonb_agg(jsonb_build_object('salida', s.titulo, 'lat', u.lat, 'lon', u.lon, 'cuando', u.actualizada_en))
      from public.ubicaciones u join public.salidas s on s.id = u.salida_id
      where u.usuario_id = (select auth.uid())), '[]'::jsonb),
    'moviles_con_avisos', coalesce((
      select jsonb_agg(jsonb_build_object('desde', a.creada_en) order by a.creada_en)
      from public.suscripciones_avisos a
      where a.usuario_id = (select auth.uid())), '[]'::jsonb),
    'correos_que_te_mandamos', coalesce((
      select jsonb_agg(jsonb_build_object('tipo', e.tipo, 'a', e.email, 'estado', e.estado, 'cuando', e.creado_en) order by e.creado_en)
      from public.correos_enviados e
      where e.usuario_id = (select auth.uid())), '[]'::jsonb),
    'uso_de_la_app', coalesce((
      select jsonb_agg(jsonb_build_object('cuando', m.creado_en, 'tipo', m.tipo, 'que', m.nombre, 'detalle', m.detalle, 'dispositivo', m.dispositivo,
                                          'version', m.version) order by m.creado_en)
      from public.metricas m
      where m.usuario_id = (select auth.uid())), '[]'::jsonb))
$$;
revoke execute on function public.mis_datos() from public, anon;
grant execute on function public.mis_datos() to authenticated;
