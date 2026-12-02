-- El taller de Jauría (pedido por el dueño el 2/12/2026): la oficina de los agentes de Claude que trabajan en la app,
-- también dentro de la administración. Cada agente apunta qué hace al empezar y al acabar; la administración lo lee.
-- Las tablas no las lee ni las escribe nadie desde la app: se escriben con `taller_apuntar` (solo el sistema, es decir,
-- la herramienta de Supabase de Claude o la clave de servicio) y se leen con `admin_taller` (solo la administración).

create table public.taller_agentes (
  id text primary key check (id in ('jefe', 'supervisor', 'nocturno', 'dia', 'domingo', 'metricas', 'ayudantes')),
  estado text not null default 'durmiendo' check (estado in ('trabajando', 'esperando', 'durmiendo')),
  ahora text check (char_length(ahora) <= 300),
  ultimo text check (char_length(ultimo) <= 300),
  enlace text check (enlace is null or enlace ~ '^https://'),
  actualizado timestamptz not null default now()
);

create table public.taller_registro (
  id bigint generated always as identity primary key,
  agente text not null references public.taller_agentes (id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 300),
  -- Si lo apuntado salió bien o mal: Juanjo va a su mesa a darle un premio o una colleja (en la pantalla).
  resultado text check (resultado in ('bien', 'mal')),
  cuando timestamptz not null default now()
);
create index taller_registro_agente on public.taller_registro (agente);
create index taller_registro_cuando on public.taller_registro (cuando desc);

create table public.taller_pizarra (
  id boolean primary key default true check (id),
  version text check (char_length(version) <= 20),
  texto text check (char_length(texto) <= 300),
  actualizado timestamptz not null default now()
);

alter table public.taller_agentes enable row level security;
alter table public.taller_registro enable row level security;
alter table public.taller_pizarra enable row level security;
revoke all on public.taller_agentes, public.taller_registro, public.taller_pizarra from anon, authenticated;

insert into public.taller_agentes (id) values ('jefe'), ('supervisor'), ('nocturno'), ('dia'), ('domingo'), ('metricas'), ('ayudantes');
insert into public.taller_pizarra (id) values (true);

-- Lo que apunta un agente. Lo que no se pasa (nulo) no se toca; `p_registro` añade una línea al parte del día.
-- El parte guarda las 300 últimas líneas.
create function public.taller_apuntar(
  p_agente text,
  p_estado text default null,
  p_ahora text default null,
  p_ultimo text default null,
  p_enlace text default null,
  p_registro text default null,
  p_version text default null,
  p_pizarra text default null,
  p_resultado text default null
) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.taller_agentes set
    estado = coalesce(p_estado, estado),
    ahora = coalesce(p_ahora, ahora),
    ultimo = coalesce(p_ultimo, ultimo),
    enlace = coalesce(p_enlace, enlace),
    actualizado = now()
  where id = p_agente;
  if not found then
    raise exception 'Ese agente no está en el taller.' using hint = 'JAU098';
  end if;
  if p_registro is not null then
    insert into public.taller_registro (agente, texto, resultado) values (p_agente, p_registro, p_resultado);
    delete from public.taller_registro where id in (
      select id from public.taller_registro order by cuando desc, id desc offset 300);
  end if;
  if p_version is not null or p_pizarra is not null then
    update public.taller_pizarra set version = coalesce(p_version, version), texto = coalesce(p_pizarra, texto), actualizado = now();
  end if;
end
$$;
revoke all on function public.taller_apuntar(text, text, text, text, text, text, text, text, text) from public, anon, authenticated;

-- Todo el taller de una vez, para la pantalla de la administración.
create function public.admin_taller() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.exigir_admin();
  return jsonb_build_object(
    'agentes', (select coalesce(jsonb_agg(to_jsonb(a) order by a.id), '[]') from public.taller_agentes a),
    'pizarra', (select to_jsonb(p) - 'id' from public.taller_pizarra p),
    'registro', (select coalesce(jsonb_agg(to_jsonb(r) - 'id' order by r.cuando desc), '[]')
                 from (select * from public.taller_registro order by cuando desc, id desc limit 40) r)
  );
end
$$;
revoke all on function public.admin_taller() from public, anon;
grant execute on function public.admin_taller() to authenticated;
