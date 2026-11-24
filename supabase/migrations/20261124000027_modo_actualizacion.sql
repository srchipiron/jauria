-- Jauría · modo actualización («En boxes»).
--
-- Un interruptor para toda la app: mientras está encendido, todo el mundo ve la pantalla «Estamos en boxes» en vez de
-- la app (lo decide el middleware), salvo la administración de Jauría, que sigue entrando para comprobar. Lo
-- enciende y apaga la administración desde /admin, con un mensaje y, si quiere, la hora a la que vuelve.

create table public.estado_sitio (
  id boolean primary key default true check (id),
  mantenimiento boolean not null default false,
  mensaje text check (length(mensaje) <= 280),
  vuelve_hacia timestamptz,
  cambiado_en timestamptz not null default now()
);
comment on table public.estado_sitio is 'Una sola fila. `mantenimiento`: la app enseña «Estamos en boxes» a todos menos a la administración.';
insert into public.estado_sitio (id) values (true);

alter table public.estado_sitio enable row level security;
revoke all on public.estado_sitio from anon, authenticated;
grant select on public.estado_sitio to anon, authenticated;
create policy "lo ve cualquiera" on public.estado_sitio for select to anon, authenticated using (true);

create function public.admin_mantenimiento(p_activo boolean, p_mensaje text, p_vuelve_hacia timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := private.exigir_admin();
begin
  update public.estado_sitio
  set mantenimiento = coalesce(p_activo, false),
      mensaje = nullif(btrim(left(p_mensaje, 280)), ''),
      vuelve_hacia = case when p_activo then p_vuelve_hacia end,
      cambiado_en = now()
  where id;
  perform private.anotar(v_yo, case when p_activo then 'Encender el modo actualización' else 'Apagar el modo actualización' end,
                         jsonb_build_object('mensaje', coalesce(p_mensaje, '')));
end
$$;
revoke all on function public.admin_mantenimiento(boolean, text, timestamptz) from public, anon;
grant execute on function public.admin_mantenimiento(boolean, text, timestamptz) to authenticated;
