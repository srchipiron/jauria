-- Jauría · «Me interesa» en las salidas (como «quizá voy»).
--
-- · `salida_interesados`: además de «Voy», «Me interesa» (como los eventos de Facebook). Lo marca quien ve lo privado del
--   club y no va todavía; al apuntarse, deja de estar «interesado» solo. Lo ven los del club, para que quien organiza
--   sepa con quién puede contar.

-- ---------------------------------------------------------------------------------------------
-- Me interesa
-- ---------------------------------------------------------------------------------------------
create table public.salida_interesados (
  salida_id uuid not null references public.salidas (id) on delete cascade,
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  club_id uuid not null references public.clubes (id) on delete cascade,
  creado_en timestamptz not null default now(),
  primary key (salida_id, usuario_id)
);
comment on table public.salida_interesados is '«Me interesa» de cada salida. El club lo pone la base de datos; al apuntarse se quita solo.';
create index salida_interesados_usuario_idx on public.salida_interesados (usuario_id);

create function private.interesados_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select s.club_id into new.club_id from public.salidas s where s.id = new.salida_id;
  new.creado_en := now();
  return new;
end
$$;
create trigger a0_reglas before insert on public.salida_interesados for each row execute function private.interesados_reglas();

-- Quien se apunta deja de estar solo «interesado».
create function private.asistencias_quita_interes()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.salida_interesados i where i.salida_id = new.salida_id and i.usuario_id = new.usuario_id;
  return null;
end
$$;
create trigger z_quita_interes after insert on public.asistencias for each row execute function private.asistencias_quita_interes();

alter table public.salida_interesados enable row level security;
revoke all on public.salida_interesados from anon, authenticated;
grant select, insert, delete on public.salida_interesados to authenticated;
create policy "los ven los del club" on public.salida_interesados for select to authenticated
  using (club_id = any ((select private.clubes_con('privado.ver'))::uuid[]));
create policy "me interesa" on public.salida_interesados for insert to authenticated
  with check (usuario_id = (select auth.uid()) and club_id = any ((select private.clubes_con('privado.ver'))::uuid[])
              and not exists (select 1 from public.asistencias a where a.salida_id = salida_interesados.salida_id and a.usuario_id = (select auth.uid())));
create policy "ya no me interesa" on public.salida_interesados for delete to authenticated
  using (usuario_id = (select auth.uid()));
