-- Migración 40: índices para las claves ajenas que no tenían (repaso general del 25/11/2026).
--
-- Sin índice, borrar una persona o un club obliga a la base de datos a recorrer tablas enteras para ver qué arrastra
-- (y lo mismo en las consultas que filtran por esas columnas). Con pocos datos no se nota; con muchos clubes, sí.
-- Quedan sin índice, a propósito, las tablas pequeñas de reparto (`permisos_rol`, `permisos_miembro`) y
-- `ajustes_manada` (una sola fila). La prueba 30 avisa si una tabla nueva trae una clave ajena sin índice.

create index if not exists noticias_autor_idx on public.noticias (autor_id);
create index if not exists noticias_editada_por_idx on public.noticias (editada_por);
create index if not exists salidas_creado_por_idx on public.salidas (creado_por);
create index if not exists solicitudes_traido_por_idx on public.solicitudes (traido_por);
create index if not exists invitaciones_aceptada_por_idx on public.invitaciones (aceptada_por);
create index if not exists invitaciones_creada_por_idx on public.invitaciones (creada_por);
create index if not exists invitaciones_solicitud_idx on public.invitaciones (solicitud_id);
create index if not exists salida_fotos_club_idx on public.salida_fotos (club_id);
create index if not exists votos_moto_del_dia_club_idx on public.votos_moto_del_dia (club_id);
create index if not exists votos_moto_del_dia_votante_idx on public.votos_moto_del_dia (votante_id);
create index if not exists ubicaciones_club_idx on public.ubicaciones (club_id);
create index if not exists ubicaciones_usuario_idx on public.ubicaciones (usuario_id);
create index if not exists incidencias_club_idx on public.incidencias (club_id);
create index if not exists encuestas_creada_por_idx on public.encuestas (creada_por);
create index if not exists encuesta_votos_usuario_idx on public.encuesta_votos (usuario_id);
create index if not exists cuota_pagos_anotada_por_idx on public.cuota_pagos (anotada_por);
-- El inicio pregunta por los pagos de uno en su club: club y persona juntos.
create index if not exists cuota_pagos_club_usuario_idx on public.cuota_pagos (club_id, usuario_id);
create index if not exists salida_interesados_club_idx on public.salida_interesados (club_id);
create index if not exists registro_moderacion_club_idx on public.registro_moderacion (club_id);
create index if not exists registro_moderacion_quien_idx on public.registro_moderacion (quien);
create index if not exists denuncias_denunciado_idx on public.denuncias (denunciado);
create index if not exists denuncias_denunciante_idx on public.denuncias (denunciante);
create index if not exists denuncias_resuelta_por_idx on public.denuncias (resuelta_por);
create index if not exists bloqueos_bloqueado_idx on public.bloqueos (bloqueado_id);
create index if not exists puntos_extra_usuario_idx on public.puntos_extra (usuario_id);
create index if not exists palmares_usuario_idx on public.palmares (usuario_id);
