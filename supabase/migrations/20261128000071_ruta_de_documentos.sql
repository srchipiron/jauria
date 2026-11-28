-- Jauría · la ruta de un documento ya no sale del servidor (segunda tanda de la auditoría de seguridad, 28/11/2026).
-- `documento_ruta` la podía llamar cualquier socio con permiso para ver el documento, y devolvía dónde está el fichero
-- en el almacén. En la nube el almacén tiene dirección pública: con la ruta, el fichero se podía abrir sin sesión y
-- pasarse como enlace, también después de salir del club. Ahora la ruta solo la lee el servidor (clave de servicio),
-- después de comprobar con la sesión de quien pide que puede ver ese documento.

revoke execute on function public.documento_ruta(uuid) from authenticated;

-- Quitar un documento: igual que antes, pero lee la ruta por sí misma (ya comprueba que quien llama lleva el club).
create or replace function public.quitar_documento(p_documento uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_club uuid;
  v_ruta text;
begin
  select d.club_id, d.ruta into v_club, v_ruta from public.documentos d where d.id = p_documento;
  if v_club is null or (select auth.uid()) is null
     or not (coalesce(private.puede('socios.gestionar', v_club), false) or coalesce(private.puede('club.administrar', v_club), false)) then
    return null;
  end if;
  delete from public.documentos d where d.id = p_documento;
  return case when found then v_ruta end;
end
$$;
revoke execute on function public.quitar_documento(uuid) from public, anon;
grant execute on function public.quitar_documento(uuid) to authenticated;
