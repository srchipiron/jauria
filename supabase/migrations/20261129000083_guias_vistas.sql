-- Guías paso a paso (29/11/2026, pedido por el dueño: un tutorial al empezar y otro al abrir la app cuando hay algo
-- nuevo). Qué guías ha visto cada persona, para no repetirlas (vale en cualquier móvil). Las guías están en lib/guias.ts.
-- Solo lo lee y lo escribe uno mismo.

create table public.guias_vistas (
  usuario_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  guia text not null check (guia ~ '^[a-z0-9-]{1,40}$'),
  vista_en timestamptz not null default now(),
  primary key (usuario_id, guia)
);
comment on table public.guias_vistas is 'Qué guías paso a paso (lib/guias.ts) ha visto cada persona. Solo suya.';
alter table public.guias_vistas enable row level security;
create policy "solo mías" on public.guias_vistas for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
grant select, insert, delete on public.guias_vistas to authenticated;
grant all on public.guias_vistas to service_role;
