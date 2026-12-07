-- Migración 120: la ruta del justificante de las cuentas, con la forma exacta que pone la app (aviso de Toni, 7/12/2026).
--
-- La regla de la 116 solo miraba que empezara por `<club>/j.`, así que aceptaba trozos como `..`. No se podía leer el
-- fichero de otro club (el almacén rechaza esas rutas), pero la descarga daba error. Ahora se exige
-- `<club>/j.<uuid>.<pdf|jpg|jpeg|png>`, como los documentos en la 63. El mismo error JAU122.

create function private.movimientos_justificante()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.justificante_ruta is not null
     and new.justificante_ruta !~ ('^' || new.club_id::text || '/j\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpe?g|png)$') then
    raise exception 'El justificante tiene que estar en la carpeta de este club.' using hint = 'JAU122';
  end if;
  return new;
end
$$;
revoke execute on function private.movimientos_justificante() from public, anon, authenticated;
create trigger a1_justificante before insert or update of justificante_ruta, club_id on public.movimientos
  for each row execute function private.movimientos_justificante();
