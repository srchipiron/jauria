-- Pruebas de la migración 117: «Llévate tus datos». Cada uno se lleva lo suyo y nada de otro.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

-- Elena (…06) con un teléfono de emergencia y un apunte en Mi taller.
insert into public.perfiles_reservados (usuario_id, telefono, emergencia_nombre, emergencia_telefono)
values ('10000000-0000-4000-8000-000000000006', '600111222', 'Su hermano', '600333444')
on conflict (usuario_id) do update set emergencia_nombre = excluded.emergencia_nombre;
insert into public.taller_apuntes (usuario_id, moto_id, fecha, clase, que, coste)
select '10000000-0000-4000-8000-000000000006', m.id, '2026-11-02', 'otro', 'Cambio de aceite de la prueba 101', 89.50
from public.motos m where m.usuario_id = '10000000-0000-4000-8000-000000000006' limit 1;

select tests.como('10000000-0000-4000-8000-000000000006');
select is(public.mis_datos() -> 'cuenta' ->> 'email', 'socio@demo.test', 'sale tu email');
select is(public.mis_datos() -> 'perfil' ->> 'nombre', 'Elena Vargas', 'y tu perfil');
select is(public.mis_datos() -> 'datos_reservados' ->> 'emergencia_nombre', 'Su hermano', 'y lo reservado, que es tuyo');
select ok(public.mis_datos() -> 'taller_apuntes' @> '[{"que": "Cambio de aceite de la prueba 101"}]', 'y Mi taller');
select ok(jsonb_array_length(public.mis_datos() -> 'clubes') >= 1, 'y tus clubes');
reset role;

-- Javi (…07) no ve nada de Elena.
select tests.como('10000000-0000-4000-8000-000000000007');
select ok(not (public.mis_datos()::text like '%prueba 101%') and not (public.mis_datos()::text like '%Su hermano%'), 'lo de otro no sale');
reset role;

-- Sin cuenta, nada.
set local role anon;
select throws_ok($$select public.mis_datos()$$, '42501', null, 'sin cuenta no se puede');
reset role;

select * from finish();
rollback;
