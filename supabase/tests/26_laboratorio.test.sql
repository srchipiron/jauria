-- Pruebas del laboratorio (migración 36): usuarios de prueba y puntos puestos a mano. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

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

-- 99 administra Jauría · 09 es socio de Viento Sur (c…01) con cuenta de laboratorio · 07 es otro socio (persona real).
update auth.users set email = 'toni@lab.jauria.test' where id = '10000000-0000-4000-8000-000000000009';
select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.error_de($$select public.admin_lab_marcar('10000000-0000-4000-8000-000000000009')$$), 'JAU090', 'un socio no marca usuarios de laboratorio');

select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is(tests.error_de($$select public.admin_dar_puntos('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000009', 500)$$),
          'JAU095', 'a una persona real no se le dan puntos a mano');

select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is(tests.error_de($$select public.admin_lab_marcar('10000000-0000-4000-8000-000000000007')$$), 'JAU095', 'una persona real no se marca como de prueba');
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select lives_ok($$select public.admin_lab_marcar('10000000-0000-4000-8000-000000000009', 'Para probar rangos')$$, 'la administración marca un usuario de laboratorio');
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is((select count(*) from public.admin_lab_usuarios()), 1::bigint, 'y sale en su lista');

select tests.como('10000000-0000-4000-8000-000000000007');
select set_config('tests.antes', tests.puntos('10000000-0000-4000-8000-000000000009')::text, true);
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select lives_ok($$select public.admin_dar_puntos('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000009', 1500, 'Subir a Lobo')$$,
                'le da puntos');
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is(tests.error_de($$select public.admin_dar_puntos('c0000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000009', 10)$$),
          'JAU095', 'solo en un club suyo');

select tests.como('10000000-0000-4000-8000-000000000007');
select is(tests.puntos('10000000-0000-4000-8000-000000000009') - current_setting('tests.antes')::int, 1500, 'los demás lo ven en La Manada');
select tests.como('10000000-0000-4000-8000-000000000009');
select is((select puntos from public.mis_puntos('c0000000-0000-4000-8000-000000000001') where concepto = 'ajuste'), 1500, 'y él en su historial');

select * from finish();
rollback;
