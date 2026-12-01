-- Un club que no lleva cuotas (1/12/2026: Sabinal, el club piloto, no las tiene). Quien administra el club lo apaga en
-- «Web del club» y la app deja de enseñar las cuotas (menús, inicio, carné). Las tablas de cuotas no se tocan: si un día
-- las vuelve a encender, sigue todo como estaba.
alter table public.clubes add column sin_cuotas boolean not null default false;
comment on column public.clubes.sin_cuotas is 'El club no lleva cuotas: la app no las enseña (lo cambia quien administra el club).';
grant select (sin_cuotas) on public.clubes to anon;
