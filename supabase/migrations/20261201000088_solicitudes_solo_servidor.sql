-- Auditoría completa del 1/12/2026: «Quiero unirme» y «Crea tu club o grupo» se podían mandar por la API con cualquier
-- cuenta (también una recién creada por un enlace abierto), sin el control antirrobots. La 78 solo se lo quitó a quien
-- no ha entrado. Ahora las dos las guarda solo el servidor (con la clave de servicio, tras el control antirrobots), salvo
-- «Quiero ser socio», que el simpatizante manda con su sesión y siempre a su nombre (lo comprueba además `a0_usuario`).
revoke insert on public.peticiones_alta from authenticated;
drop policy if exists "cualquiera la manda" on public.peticiones_alta;

drop policy if exists "mandar solicitud" on public.solicitudes;
create policy "quiero ser socio" on public.solicitudes for insert to authenticated
  with check (
    estado = 'pendiente'
    and usuario_id = (select auth.uid())
    and exists (select 1 from public.clubes c where c.id = club_id and c.activo)
  );
