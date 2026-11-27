-- Pruebas de la migración 57: el aviso de «salida nueva» no sale a quien ya va. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(2);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- El presidente de Viento Sur (01) crea una salida.
select tests.como('10000000-0000-4000-8000-000000000001');
insert into public.salidas (id, club_id, titulo, fecha, punto_encuentro)
values ('50000000-0000-4000-8000-000000000057', 'c0000000-0000-4000-8000-000000000001', 'Ruta nueva', now() + interval '5 days', 'Plaza');

-- Un socio (07) que no la ha abierto tiene el aviso.
select tests.como('10000000-0000-4000-8000-000000000007');
select ok(exists (select 1 from public.mis_avisos('c0000000-0000-4000-8000-000000000001')
                  where tipo = 'salida_nueva' and ref = '50000000-0000-4000-8000-000000000057'),
  'quien no la ha abierto ve el aviso de salida nueva');

-- Se apunta sin abrirla (desde un enlace): el aviso desaparece.
insert into public.asistencias (salida_id) values ('50000000-0000-4000-8000-000000000057');
select ok(not exists (select 1 from public.mis_avisos('c0000000-0000-4000-8000-000000000001')
                      where tipo = 'salida_nueva' and ref = '50000000-0000-4000-8000-000000000057'),
  'quien ya va no tiene aviso de salida nueva');

select * from finish();
rollback;
