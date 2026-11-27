-- Pruebas de la migración 58: la administración ajusta los puntos de La Manada de una persona de verdad, con motivo.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.como(p_usuario uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.error_de(p_sql text) returns text language plpgsql as $$
declare
  v_pista text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_pista = pg_exception_hint;
  return coalesce(nullif(v_pista, ''), sqlstate);
end
$$;
create function tests.puntos(p_usuario uuid) returns int language sql as $$
  select m.puntos from public.manada('c0000000-0000-4000-8000-000000000001') m where m.usuario_id = p_usuario
$$;

-- 99 administra Jauría · 09 es socio de Viento Sur (c…01) · 07 es otro socio · 01 preside Viento Sur.
select tests.como('10000000-0000-4000-8000-000000000001');
select is(tests.error_de($$select public.admin_ajustar_puntos('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000009', 50, 'Premio del club')$$),
          'JAU090', 'ni el presidente de su club ajusta puntos');
select tests.como('10000000-0000-4000-8000-000000000099', 'aal1');
select is(tests.error_de($$select public.admin_ajustar_puntos('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000009', 50, 'Premio del club')$$),
          'JAU090', 'la administración sin el segundo paso, tampoco');

select tests.como('10000000-0000-4000-8000-000000000007');
select set_config('tests.antes', tests.puntos('10000000-0000-4000-8000-000000000009')::text, true);

select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is(tests.error_de($$select public.admin_ajustar_puntos('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000009', 50, '  ')$$),
          'JAU097', 'sin motivo no vale');
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is(tests.error_de($$select public.admin_ajustar_puntos('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000009', 5000, 'Demasiado')$$),
          'JAU097', 'más de 1.000 de golpe no vale');
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is(tests.error_de($$select public.admin_ajustar_puntos('c0000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000009', 50, 'Otro club')$$),
          'JAU097', 'solo en un club suyo');
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is(tests.error_de($$select public.admin_ajustar_puntos('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000099', 50, 'Para mí')$$),
          'JAU097', 'nadie se ajusta a sí mismo');

select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select lives_ok($$select public.admin_ajustar_puntos('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000009', 100, 'Fue a la ruta y el móvil no marcó')$$,
                'a una persona de verdad, con motivo, sí');
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select lives_ok($$select public.admin_ajustar_puntos('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000009', -30, 'Foto repetida')$$,
                'y también quitar');

select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.puntos('10000000-0000-4000-8000-000000000009') - current_setting('tests.antes')::int, 70, 'La Manada suma los ajustes');
select tests.como('10000000-0000-4000-8000-000000000009');
select is((select count(*) from public.mis_puntos('c0000000-0000-4000-8000-000000000001', 50) where concepto = 'ajuste' and detalle = 'Foto repetida'), 1::bigint,
          'él ve el motivo en su historial');

-- Deshacer.
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select set_config('tests.id', (select j->>'id' from public.admin_ajustes_de('10000000-0000-4000-8000-000000000009') a,
                                      jsonb_array_elements(a.ajustes) j
                               where a.club_id = 'c0000000-0000-4000-8000-000000000001' and j->>'motivo' = 'Foto repetida'), true);
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select lives_ok(format('select public.admin_quitar_ajuste(%L)', current_setting('tests.id')), 'la administración deshace un ajuste');
select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.puntos('10000000-0000-4000-8000-000000000009') - current_setting('tests.antes')::int, 100, 'y deja de contar');

select * from finish();
rollback;
