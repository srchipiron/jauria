-- Jauría · «Lo he leído» en las noticias.
--
-- Cada socio marca una noticia como leída. Él ve la suya; quien publica noticias en el club ve quién la ha leído
-- (para saber si un aviso ha llegado). Marcar es voluntario: abrir la noticia no la da por leída.
--
-- Error nuevo (HINT):
--   JAU060  Solo los socios del club marcan sus noticias como leídas.

create table public.noticias_leidas (
  noticia_id uuid not null references public.noticias (id) on delete cascade,
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  club_id uuid not null references public.clubes (id) on delete cascade,
  leida_en timestamptz not null default now(),
  primary key (noticia_id, usuario_id)
);
comment on table public.noticias_leidas is 'Quién ha marcado cada noticia como leída. El club lo pone la base de datos.';
create index noticias_leidas_usuario_idx on public.noticias_leidas (usuario_id);
create index noticias_leidas_club_idx on public.noticias_leidas (club_id);

create function private.noticias_leidas_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_noticia public.noticias;
begin
  select * into v_noticia from public.noticias n where n.id = new.noticia_id;
  if v_noticia.id is null then
    return new;  -- ya protestará la clave ajena
  end if;
  new.club_id := v_noticia.club_id;
  new.leida_en := now();
  -- Con sesión de usuario: tiene que ser socio activo de ese club y poder ver esa noticia.
  if (select auth.uid()) is not null
     and (not (v_noticia.club_id = any (private.mis_clubes()))
          or (v_noticia.visibilidad = 'socios' and not private.puede('privado.ver', v_noticia.club_id))) then
    raise exception 'Solo los socios del club marcan sus noticias como leídas.' using hint = 'JAU060';
  end if;
  return new;
end
$$;
create trigger a0_reglas before insert on public.noticias_leidas
  for each row execute function private.noticias_leidas_reglas();

alter table public.noticias_leidas enable row level security;
revoke all on public.noticias_leidas from anon, authenticated;
grant select, insert, delete on public.noticias_leidas to authenticated;

create policy "las mías y las de mi club si publico" on public.noticias_leidas for select to authenticated
  using (usuario_id = (select auth.uid()) or club_id = any ((select private.clubes_con('noticias.publicar'))::uuid[]));
create policy "la marco yo" on public.noticias_leidas for insert to authenticated
  with check (usuario_id = (select auth.uid()));
create policy "la desmarco yo" on public.noticias_leidas for delete to authenticated
  using (usuario_id = (select auth.uid()));
