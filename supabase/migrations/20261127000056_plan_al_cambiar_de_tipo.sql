-- Jauría · el plan sigue al tipo (27/11/2026).
--
-- Un grupo nace en el plan gratis y un club en el plan Club (migración 39). Pero si un club pasaba a grupo en «Web del
-- club», su suscripción se quedaba en Club y «Plan del grupo» le enseñaba precios de club. Ahora, al cambiar de tipo, el
-- plan pasa al de partida del tipo nuevo, solo si la administración no ha pactado un precio ni ha cambiado a un plan
-- distinto del de partida (grande o a medida se respetan).

create function private.plan_al_cambiar_de_tipo()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.tipo = 'grupo' then
    update public.suscripciones set plan = 'gratis', cambiada_en = now()
      where club_id = new.id and plan = 'club' and importe_anual is null;
  else
    update public.suscripciones set plan = 'club', cambiada_en = now()
      where club_id = new.id and plan = 'gratis' and importe_anual is null;
  end if;
  return null;
end
$$;
create trigger z_plan_al_cambiar_de_tipo after update of tipo on public.clubes
  for each row when (new.tipo is distinct from old.tipo)
  execute function private.plan_al_cambiar_de_tipo();

-- Los grupos que ya pasaron de club a grupo antes de esto.
update public.suscripciones s set plan = 'gratis', cambiada_en = now()
from public.clubes c
where c.id = s.club_id and c.tipo = 'grupo' and s.plan = 'club' and s.importe_anual is null;
