-- El freno del chat aguanta mensajes a la vez (6/12/2026, lo encontró Toni).
--
-- El freno (como mucho 10 mensajes cada 30 segundos por persona, JAU046, disparador `a1_freno`) contaba antes de
-- insertar sin candado: con 30 mensajes mandados a la vez entraban 13-18. Lo mismo que los topes de la migración 107,
-- con el mismo arreglo: `a0_candado` (va antes que `a0_reglas` y `a1_freno` por orden alfabético) coge un candado de la
-- transacción por persona; la siguiente espera y su recuento ya ve lo que dejó la anterior.
-- El autor sale de su valor por defecto (auth.uid()), que ya está puesto cuando corren los disparadores.
-- No cambia el freno ni su mensaje.

create trigger a0_candado before insert on public.chat_mensajes
  for each row execute function private.candado_por_persona('autor_id');
