-- Votar en una encuesta, uno detrás de otro (15/12/2026, lo encontró Toni la noche del 15/12): `votar_encuesta` borraba
-- los votos de la persona y metía los nuevos sin candado. Ahora cada persona vota de una en una en cada encuesta.

create or replace function public.votar_encuesta(p_encuesta uuid, p_opciones int[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_e public.encuestas;
  v_yo uuid := (select auth.uid());
begin
  select * into v_e from public.encuestas e where e.id = p_encuesta;
  if v_e.id is null or v_yo is null or not private.puede('privado.ver', v_e.club_id) then
    raise exception 'Solo votan los socios del club.' using hint = 'JAU103';
  end if;
  -- Un voto de cada persona a la vez en cada encuesta: sin esto, varios votos mandados juntos no se veían entre sí y
  -- quedaban dos o tres filas suyas en una encuesta de una sola opción.
  perform pg_advisory_xact_lock(hashtextextended('voto:' || p_encuesta::text || ':' || v_yo::text, 0));
  if v_e.cierra_en is not null and v_e.cierra_en <= now() then
    raise exception 'La encuesta ya está cerrada.' using hint = 'JAU100';
  end if;
  if exists (select 1 from unnest(coalesce(p_opciones, '{}')) o where o < 1 or o > cardinality(v_e.opciones)) then
    raise exception 'Esa opción no existe en la encuesta.' using hint = 'JAU101';
  end if;
  if not v_e.varias and cardinality(coalesce(p_opciones, '{}')) > 1 then
    raise exception 'En esta encuesta solo se elige una opción.' using hint = 'JAU102';
  end if;
  delete from public.encuesta_votos v where v.encuesta_id = p_encuesta and v.usuario_id = v_yo;
  insert into public.encuesta_votos (encuesta_id, usuario_id, opcion)
  select p_encuesta, v_yo, o from (select distinct unnest(coalesce(p_opciones, '{}')) as o) d;
end
$$;

revoke all on function public.votar_encuesta(uuid, int[]) from public, anon;
grant execute on function public.votar_encuesta(uuid, int[]) to authenticated;
