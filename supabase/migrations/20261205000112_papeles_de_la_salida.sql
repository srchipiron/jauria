-- Los papeles de una salida: quién abre la ruta, quién cierra (la «escoba»), quién lleva el botiquín y quién sabe de
-- mecánica. Lo aconseja el RACE para rodar en grupo y lo piden los tres estudios de lo que necesitan los moteros
-- (docs/estudio-moteros). Los reparte quien lleva la salida entre los que van; cada papel, una persona.

create type public.papel_en_ruta as enum ('guia', 'escoba', 'botiquin', 'mecanico');

create table public.salida_papeles (
  salida_id uuid not null references public.salidas (id) on delete cascade,
  papel public.papel_en_ruta not null,
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  club_id uuid not null references public.clubes (id) on delete cascade,
  puesto_en timestamptz not null default now(),
  primary key (salida_id, papel)
);
comment on table public.salida_papeles is 'Quién abre, cierra, lleva el botiquín o sabe de mecánica en una salida. Solo por repartir_papeles.';
create index salida_papeles_usuario_idx on public.salida_papeles (usuario_id);
create index salida_papeles_club_idx on public.salida_papeles (club_id);

alter table public.salida_papeles enable row level security;
revoke all on public.salida_papeles from anon, authenticated;
grant select on public.salida_papeles to authenticated;
-- Lo ven quienes ven lo privado del club (como la lista de quién va).
create policy "los ven los del club" on public.salida_papeles for select to authenticated
  using (club_id = any ((select private.clubes_con('privado.ver'))::uuid[]));

create trigger zz_registro_admin after insert or update or delete on public.salida_papeles
  for each row execute function private.anotar_admin_en_club();

-- Repartir los papeles de una vez (nulo = nadie). Quien lleva la salida: quien organiza salidas en el club o, en un
-- grupo, quien la propuso. Solo entre los que van, y no en una salida cancelada o que ya pasó.
create function public.repartir_papeles(p_salida uuid, p_guia uuid, p_escoba uuid, p_botiquin uuid, p_mecanico uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_salida public.salidas;
  v_yo uuid := (select auth.uid());
  v_papel public.papel_en_ruta;
  v_quien uuid;
begin
  select * into v_salida from public.salidas s where s.id = p_salida;
  if v_salida.id is null
     or not (private.puede('salidas.organizar', v_salida.club_id)
             or (v_salida.creado_por = v_yo and private.puede('salidas.proponer', v_salida.club_id))) then
    raise exception 'Solo quien lleva la salida reparte los papeles.' using hint = 'JAU118';
  end if;
  if v_salida.estado = 'cancelada' or v_salida.fecha < now() - interval '12 hours' then
    raise exception 'La salida ya ha pasado o está cancelada.' using hint = 'JAU022';
  end if;
  foreach v_papel in array enum_range(null::public.papel_en_ruta) loop
    v_quien := case v_papel when 'guia' then p_guia when 'escoba' then p_escoba when 'botiquin' then p_botiquin else p_mecanico end;
    if v_quien is null then
      delete from public.salida_papeles where salida_id = p_salida and papel = v_papel;
    else
      if not exists (select 1 from public.asistencias a where a.salida_id = p_salida and a.usuario_id = v_quien) then
        raise exception 'Los papeles son para quien va a la salida.' using hint = 'JAU119';
      end if;
      insert into public.salida_papeles (salida_id, papel, usuario_id, club_id)
      values (p_salida, v_papel, v_quien, v_salida.club_id)
      on conflict (salida_id, papel) do update set usuario_id = excluded.usuario_id, puesto_en = now()
        where public.salida_papeles.usuario_id is distinct from excluded.usuario_id;
    end if;
  end loop;
end $$;
revoke all on function public.repartir_papeles(uuid, uuid, uuid, uuid, uuid) from public, anon;
grant execute on function public.repartir_papeles(uuid, uuid, uuid, uuid, uuid) to authenticated;

-- Quien deja de ir deja su papel libre.
create function private.asistencias_quita_papel()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.salida_papeles p where p.salida_id = old.salida_id and p.usuario_id = old.usuario_id;
  return old;
end $$;
create trigger z_quita_papel after delete on public.asistencias
  for each row execute function private.asistencias_quita_papel();
