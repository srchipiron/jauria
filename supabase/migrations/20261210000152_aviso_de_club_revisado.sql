-- Jauría · quien crea su club o grupo se entera de que está revisado (10/12/2026, pedido por el dueño: «avisa tanto
-- de que tengo que validarlo como de que está validado una vez lo haga»).
-- Al darlo por bueno, el equipo de Jauría (quien lo revisa) deja un mensaje en el chat general del club: les salta el
-- aviso al móvil como cualquier mensaje y queda escrito. El correo lo manda el servidor (`correoDeClubRevisado`).
-- Solo la primera vez (si ya estaba revisado no se repite).

create or replace function public.admin_revisar_club(p_club uuid, p_bueno boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
  v_nombre text;
  v_tipo text;
  v_revisado boolean;
  v_vetados int := 0;
begin
  select c.nombre, c.tipo::text, c.revisado into v_nombre, v_tipo, v_revisado from public.clubes c where c.id = p_club;
  if v_nombre is null then
    raise exception 'Ese club no existe.' using hint = 'JAU090';
  end if;
  if p_bueno then
    -- Bueno: como cualquier club (público); su junta puede hacerlo privado si quiere.
    update public.clubes set revisado = true, privado = false where id = p_club;
    if not v_revisado then
      insert into public.chat_mensajes (club_id, canal, autor_id, texto)
      values (p_club, 'general', v_yo,
        'Hola, soy del equipo de Jauría. Hemos revisado ' || v_nombre || ' y está todo bien: desde ahora '
        || case when v_tipo = 'grupo' then 'el grupo' else 'el club' end
        || ' sale en Jauría y vuestra web está abierta. Si necesitáis algo, escribid aquí. ¡Buenas rutas!');
    end if;
  else
    insert into private.conexiones_vetadas (huella, hasta, motivo)
    select distinct p.ip_huella, now() + interval '7 days', 'Rechazado: ' || v_nombre
    from public.peticiones_alta p where p.club_id = p_club and p.ip_huella is not null
    on conflict (huella) do update set hasta = excluded.hasta, motivo = excluded.motivo;
    insert into private.vetados (email, motivo)
    select distinct lower(btrim(e.email)), 'Rechazado: ' || v_nombre
    from (
      select p.contacto_email as email from public.peticiones_alta p where p.club_id = p_club
      union all
      select u.email from public.miembros m join auth.users u on u.id = m.usuario_id
      where m.club_id = p_club and m.rol = 'presidente'
    ) e
    where e.email is not null
    on conflict (email) do nothing;
    get diagnostics v_vetados = row_count;
    -- Fuera entero (sus fotos las quita el servidor, que tiene la lista antes de borrar).
    delete from public.clubes where id = p_club;
  end if;
  perform private.anotar(v_yo, case when p_bueno then 'Club revisado: está bien' else 'Club rechazado: borrado y bloqueado' end,
    jsonb_build_object('club', v_nombre, 'correos_vetados', v_vetados));
end
$$;
revoke all on function public.admin_revisar_club(uuid, boolean) from public, anon;
grant execute on function public.admin_revisar_club(uuid, boolean) to authenticated;
