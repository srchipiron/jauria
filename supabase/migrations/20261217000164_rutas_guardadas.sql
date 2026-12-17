-- Jauría · «Guardar para hacerla» (17/12/2026, idea de Family Bike apuntada en PENDIENTES: guardar rutas «pendientes»).
-- Quien tiene cuenta guarda desde la página pública de una salida abierta la ruta que le gusta; en «Rutas abiertas» le
-- salen sus rutas guardadas, para hacerlas con su club o ir a la próxima. Solo las ve quien las guarda.
-- Errores: JAU159 (no es una salida abierta con ruta, o ya tienes 100 guardadas).

create table public.rutas_guardadas (
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  salida_id uuid not null references public.salidas (id) on delete cascade,
  guardada_en timestamptz not null default now(),
  primary key (usuario_id, salida_id)
);
comment on table public.rutas_guardadas is 'Rutas abiertas que alguien guarda para hacerlas (desde su página pública). Solo de quien las guarda.';
create index rutas_guardadas_salida_idx on public.rutas_guardadas (salida_id);

-- Solo salidas abiertas con ruta; como mucho 100 por persona.
create function private.rutas_guardadas_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.usuario_id := (select auth.uid());
  new.guardada_en := now();
  if new.usuario_id is null then
    raise exception 'Entra con tu cuenta para guardar rutas.' using hint = 'JAU159';
  end if;
  if not exists (select 1 from public.salidas s where s.id = new.salida_id and s.abierta and s.ruta is not null) then
    raise exception 'Solo se guardan rutas abiertas con su trazado.' using hint = 'JAU159';
  end if;
  if (select count(*) from public.rutas_guardadas g where g.usuario_id = new.usuario_id) >= 100 then
    raise exception 'Como mucho 100 rutas guardadas. Quita alguna para guardar otra.' using hint = 'JAU159';
  end if;
  return new;
end
$$;
create trigger a0_candado before insert on public.rutas_guardadas
  for each row execute function private.candado_por_persona('usuario_id');
create trigger a_reglas before insert on public.rutas_guardadas
  for each row execute function private.rutas_guardadas_reglas();

alter table public.rutas_guardadas enable row level security;
create policy "solo mías" on public.rutas_guardadas for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

revoke all on public.rutas_guardadas from anon, authenticated;
grant select, delete on public.rutas_guardadas to authenticated;
grant insert (salida_id) on public.rutas_guardadas to authenticated;
grant all on public.rutas_guardadas to service_role;
