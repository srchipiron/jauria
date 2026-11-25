-- Pruebas de los ajustes de La Manada (rangos y puntos que cambia la administración). Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.como(p_usuario uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.rangos(p_primero text default 'Cachorro', p_desde2 int default 300) returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('nombre', p_primero, 'desde', 0, 'lema', 'Empiezas', 'color', '#a8a29e'),
    jsonb_build_object('nombre', 'Rodador', 'desde', p_desde2, 'lema', '', 'color', '#cd7f32'),
    jsonb_build_object('nombre', 'Lobo', 'desde', 800, 'lema', '', 'color', '#c0c0c0'),
    jsonb_build_object('nombre', 'Lobo de ruta', 'desde', 1600, 'lema', '', 'color', '#e8b923'),
    jsonb_build_object('nombre', 'Lobo veterano', 'desde', 3000, 'lema', '', 'color', '#38bdf8'),
    jsonb_build_object('nombre', 'Alfa', 'desde', 5000, 'lema', '', 'color', '#a78bfa'),
    jsonb_build_object('nombre', 'Leyenda', 'desde', 8000, 'lema', '', 'color', '#f43f5e'))
$$;
create function tests.puntos(p_salida int default 100) returns jsonb language sql as $$
  select jsonb_build_object('salida', p_salida, 'km_tope', 200, 'organizar', 150, 'por_asistente', 10, 'tope_asistentes', 100, 'foto', 10,
                            'fotos_por_salida', 5, 'moto_del_dia', 50, 'reto', 75, 'puntual', 25, 'traer', 200, 'estrella', 4000)
$$;

-- Los ve cualquiera, también sin entrar.
set local role anon;
select is((select jsonb_array_length(rangos) from public.ajustes_manada), 7, 'los rangos los ve cualquiera');
reset role;

-- Una presidenta no los cambia (ni a mano ni con la función).
select tests.como('10000000-0000-4000-8000-000000000001', 'aal2');
select throws_ok($$ select public.admin_guardar_ajustes_manada(tests.rangos(), tests.puntos()) $$, 'P0001', null,
                 'solo la administración cambia los rangos y los puntos (JAU090)');
select throws_ok($$ update public.ajustes_manada set puntos = '{}' $$, '42501', null, 'ni a mano');

-- La administración (con el segundo paso) sí, y con datos válidos.
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select throws_ok($$ select public.admin_guardar_ajustes_manada(tests.rangos('Cachorro', 0), tests.puntos()) $$, 'P0001', null,
                 'los rangos van de menos a más puntos (JAU094)');
select lives_ok($$ select public.admin_guardar_ajustes_manada(tests.rangos('Cachorrillo'), tests.puntos(150)) $$, 'guarda unos ajustes válidos');
select is((select rangos->0->>'nombre' from public.ajustes_manada), 'Cachorrillo', 'el rango cambia de nombre');

-- Y la manada cuenta con el nuevo valor: cada salida da 150 en vez de 100.
select tests.como('10000000-0000-4000-8000-000000000007');
select ok((select (puntos - (rutas * 150 + km_puntos + organizar_puntos + fotos * 10 + motos_del_dia * 50 + retos * 75 + puntuales * 25 + traidos * 200)) = 0
           from public.manada('c0000000-0000-4000-8000-000000000001') where usuario_id = '10000000-0000-4000-8000-000000000007'),
          'los puntos se cuentan con los ajustes nuevos');

select * from finish();
rollback;
