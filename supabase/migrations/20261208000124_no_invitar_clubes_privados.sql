-- No se invita a un club privado a una salida (pruebas de seguridad de Toni, 8/12/2026). `clubes_para_invitar` ya no
-- los enseñaba, pero `invitar_club` no lo miraba: quien supiera el id de un club privado podía invitarlo. Hoy no pasa
-- (los ids no se ven), pero la regla va en la base de datos, no en la lista. Mismo error que el resto (JAU130).
-- Prueba: supabase/tests/108_no_invitar_clubes_privados.test.sql

create or replace function public.invitar_club(p_salida uuid, p_club uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_s public.salidas;
begin
  select * into v_s from public.salidas s where s.id = p_salida;
  if v_s.id is null or not private.puede('salidas.organizar', v_s.club_id) or not v_s.oficial
     or v_s.estado <> 'programada' or v_s.fecha < now() then
    raise exception 'Solo quien organiza salidas invita a otro club, y solo a una salida oficial que aún no ha pasado.' using hint = 'JAU129';
  end if;
  perform pg_advisory_xact_lock(hashtext('salida_clubes:' || p_salida::text));
  if p_club = v_s.club_id
     or not exists (select 1 from public.clubes c where c.id = p_club and c.activo and not c.privado)
     or (select count(*) from private.salida_clubes x where x.salida_id = p_salida) >= 10 then
    raise exception 'Como mucho 10 clubes invitados por salida, y no el propio.' using hint = 'JAU130';
  end if;
  insert into private.salida_clubes (salida_id, club_id, anfitrion_id, invitada_por)
  values (p_salida, p_club, v_s.club_id, (select auth.uid()))
  on conflict (salida_id, club_id) do nothing;
end
$$;
