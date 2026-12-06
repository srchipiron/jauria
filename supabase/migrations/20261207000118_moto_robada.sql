-- Migración 118: ficha antirrobo y cartel de «moto robada» (compendio de los estudios, punto 12).
--
-- `motos_antirrobo`: lo que sirve para encontrar una moto robada (bastidor, color, señas que la distinguen), una fila
-- por moto y solo de su dueño, como la matrícula (migración 70). Si se la roban, apunta cuándo y dónde, un teléfono de
-- contacto y un aviso: desde ese momento el cartel se ve sin cuenta en `/robada/<cartel>` para pasarlo por WhatsApp.
-- `public.moto_robada(cartel)` lo da (con la matrícula y la foto de la moto), solo mientras está robada: al marcarla
-- recuperada, el enlace deja de enseñar nada. El cartel es un texto al azar que solo conoce el dueño hasta que lo pasa.
--
-- «Llévate tus datos» (migración 117) se lleva también la ficha: `mis_datos` pasa a `private.mis_datos_base` y la nueva
-- le añade `antirrobo`.
--
-- Errores nuevos:
--   JAU125  Esa moto no es tuya (ficha antirrobo).
--   JAU126  El bastidor no parece bien escrito (de 11 a 17 letras y números, sin I, O ni Q).

create table public.motos_antirrobo (
  moto_id uuid primary key references public.motos (id) on delete cascade,
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  bastidor text check (bastidor is null or bastidor ~ '^[A-HJ-NPR-Z0-9]{11,17}$'),
  color text check (color is null or char_length(color) between 1 and 40),
  senas text check (senas is null or char_length(senas) between 1 and 300),
  robada_en date,
  robada_donde text check (robada_donde is null or char_length(robada_donde) between 1 and 120),
  contacto text check (contacto is null or char_length(contacto) between 6 and 30),
  aviso text check (aviso is null or char_length(aviso) between 1 and 300),
  cartel text not null unique default replace(gen_random_uuid()::text, '-', ''),
  actualizado_en timestamptz not null default now()
);
comment on table public.motos_antirrobo is 'Ficha antirrobo de cada moto (solo su dueño). Si está robada (robada_en), el cartel se ve sin cuenta con moto_robada(cartel).';
create index motos_antirrobo_usuario_idx on public.motos_antirrobo (usuario_id);

create function private.motos_antirrobo_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_dueno uuid;
begin
  if tg_op = 'UPDATE' then
    new.moto_id := old.moto_id;
    new.cartel := old.cartel;
  end if;
  select m.usuario_id into v_dueno from public.motos m where m.id = new.moto_id;
  if v_dueno is null or ((select auth.uid()) is not null and v_dueno <> (select auth.uid())) then
    raise exception 'Esa moto no es tuya.' using hint = 'JAU125';
  end if;
  new.usuario_id := v_dueno;
  new.bastidor := nullif(upper(regexp_replace(coalesce(new.bastidor, ''), '[\s.-]', '', 'g')), '');
  if new.bastidor is not null and new.bastidor !~ '^[A-HJ-NPR-Z0-9]{11,17}$' then
    raise exception 'El bastidor no parece bien escrito: son de 11 a 17 letras y números, sin I, O ni Q.' using hint = 'JAU126';
  end if;
  -- Recuperada: se quitan los datos del robo y el cartel deja de verse.
  if new.robada_en is null then
    new.robada_donde := null;
    new.aviso := null;
  end if;
  new.actualizado_en := now();
  return new;
end
$$;
create trigger a_reglas before insert or update on public.motos_antirrobo
  for each row execute function private.motos_antirrobo_reglas();

alter table public.motos_antirrobo enable row level security;
create policy "solo mía" on public.motos_antirrobo for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
revoke all on public.motos_antirrobo from anon, authenticated;
grant select, delete on public.motos_antirrobo to authenticated;
grant insert (moto_id, bastidor, color, senas, robada_en, robada_donde, contacto, aviso) on public.motos_antirrobo to authenticated;
-- `moto_id` también, para guardar con «insertar o cambiar» (upsert); el disparador no deja cambiarla.
grant update (moto_id, bastidor, color, senas, robada_en, robada_donde, contacto, aviso) on public.motos_antirrobo to authenticated;
grant all on public.motos_antirrobo to service_role;

-- El cartel, para cualquiera que tenga el enlace, solo mientras la moto está robada.
create function public.moto_robada(p_cartel text)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'moto', m.nombre, 'tipo', m.tipo, 'foto', m.foto_ruta, 'matricula', r.matricula,
    'bastidor', a.bastidor, 'color', a.color, 'senas', a.senas,
    'robada_en', a.robada_en, 'donde', a.robada_donde, 'contacto', a.contacto, 'aviso', a.aviso,
    'club', (select c.nombre from public.miembros mi join public.clubes c on c.id = mi.club_id
             where mi.usuario_id = a.usuario_id and mi.activo and not c.privado
             order by mi.alta_en limit 1))
  from public.motos_antirrobo a
  join public.motos m on m.id = a.moto_id
  left join public.motos_reservado r on r.moto_id = a.moto_id
  where a.cartel = p_cartel and a.robada_en is not null and p_cartel ~ '^[0-9a-f]{32}$'
$$;
revoke execute on function public.moto_robada(text) from public;
grant execute on function public.moto_robada(text) to anon, authenticated;

-- «Llévate tus datos» se lleva también la ficha antirrobo.
alter function public.mis_datos() rename to mis_datos_base;
alter function public.mis_datos_base() set schema private;
revoke execute on function private.mis_datos_base() from public, anon, authenticated;

create function public.mis_datos()
returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.mis_datos_base() || jsonb_build_object('antirrobo', coalesce((
    select jsonb_agg(jsonb_build_object('moto', m.nombre, 'bastidor', a.bastidor, 'color', a.color, 'senas', a.senas,
                                        'robada_en', a.robada_en, 'robada_donde', a.robada_donde, 'contacto', a.contacto))
    from public.motos_antirrobo a join public.motos m on m.id = a.moto_id
    where a.usuario_id = (select auth.uid())), '[]'::jsonb))
$$;
revoke execute on function public.mis_datos() from public, anon;
grant execute on function public.mis_datos() to authenticated;
